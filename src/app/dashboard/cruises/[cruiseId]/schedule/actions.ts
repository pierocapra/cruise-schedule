"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { pickPreviousCruises } from "@/lib/cruises/previous-cruise";
import { groupDaysOffByMember } from "@/lib/crew/day-off";
import {
  MAX_DAILY_EXTRACTIONS,
  extractionWindowStart,
} from "@/lib/extraction/extraction-limit";
import { createGeminiClientFromEnv } from "@/lib/extraction/gemini-client";
import { ModelBusyError } from "@/lib/extraction/model-client";
import { describeIssues, planDayAcceptance } from "@/lib/scheduling/accept-day";
import { pickFixedAssignments } from "@/lib/scheduling/draft-fixed";
import { buildDraftPrompt } from "@/lib/scheduling/draft-prompt";
import { DRAFT_JSON_SCHEMA, mapDraftResponse } from "@/lib/scheduling/draft-response";
import {
  type RotationHistoryRow,
  readRotationHistoryCruises,
} from "@/lib/scheduling/rotation-history";
import { listDays } from "@/lib/scheduling/schedule-overview";
import { prepareSchedulingNotes } from "@/lib/scheduling/scheduling-notes";
import { fetchAllRows } from "@/lib/supabase/fetch-all-rows";

import { draftDemoSchedule } from "./draft-demo";
import { loadSchedule } from "./load-schedule";

import { AI_NOT_AVAILABLE, isAiAllowed } from "@/lib/ai-access";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 23505 = unique_violation, 23503 = foreign_key_violation.
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

// .in() puts every id in the URL; 100 UUIDs keep it well under URL limits.
const ID_CHUNK_SIZE = 100;

const GENERIC_FAILURE = "Could not draft the schedule. Please try again.";

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

export type DraftScheduleResult =
  | { ok: true; drafted: number; skipped: number; unstaffedEvents: number }
  | {
      ok: false;
      message: string;
      // The button shows a link to Review / Crew on board.
      needsReview?: boolean;
      needsCrew?: boolean;
    };

/**
 * Asks the AI for a draft of the whole cruise. Accepted calls, and every call
 * on an event marked Ready, are sent as fixed and never changed; the other
 * events get new drafts, replacing their old ones. Nothing is written until
 * the AI's answer has been read and checked.
 */
export async function draftSchedule(cruiseId: string): Promise<DraftScheduleResult> {
  if (typeof cruiseId !== "string" || !UUID_PATTERN.test(cruiseId)) {
    return { ok: false, message: "Invalid cruise id." };
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, message: "Your session has expired. Please sign in again." };
  }

  // Demo visitors get a saved answer, never live AI.
  if (userData.user.is_anonymous) {
    return draftDemoSchedule(supabase, cruiseId);
  }

  if (!isAiAllowed(userData.user.email)) {
    return { ok: false, message: AI_NOT_AVAILABLE };
  }

  // 1. Independent reads, in parallel. All are small (no row-cap risk):
  //    cruises, roster, who's on board, days off, sources, settings.
  const [cruisesResult, crewResult, onBoardResult, daysOffResult, sourcesResult, settingsResult] =
    await Promise.all([
      supabase.from("cruises").select("id, start_date, end_date, scheduling_notes"),
      supabase.from("crew_members").select("id, name, crew_group, role, deactivated_at"),
      supabase.from("cruise_crew").select("crew_member_id").eq("cruise_id", cruiseId),
      supabase.from("crew_days_off").select("crew_member_id, day").eq("cruise_id", cruiseId),
      supabase.from("source_files").select("id").eq("cruise_id", cruiseId),
      supabase
        .from("scheduling_guidelines")
        .select("guidelines, rotation_history_cruises")
        .maybeSingle(),
    ]);

  const loadError =
    cruisesResult.error ??
    crewResult.error ??
    onBoardResult.error ??
    daysOffResult.error ??
    sourcesResult.error ??
    settingsResult.error;

  if (loadError) {
    console.error("draftSchedule: load failed", { cruiseId, loadError });
    return { ok: false, message: GENERIC_FAILURE };
  }

  const cruises = cruisesResult.data ?? [];
  const cruise = cruises.find((candidate) => candidate.id === cruiseId);
  if (!cruise) {
    return { ok: false, message: "That cruise could not be found." };
  }

  // 2. Events, through the cruise's sources (events have no cruise_id).
  const sourceIds = (sourcesResult.data ?? []).map((source) => source.id);

  const eventsResult =
    sourceIds.length === 0
      ? { ok: true as const, rows: [] }
      : await fetchAllRows((from, to) =>
          supabase
            .from("extracted_events")
            .select(
              "id, event_date, start_time, end_time, ends_next_day, venue, type, title, notes, reviewed, crew_ready_at",
            )
            .in("source_file_id", sourceIds)
            .order("id")
            .range(from, to),
        );

  if (!eventsResult.ok) {
    console.error("draftSchedule: events load failed", { cruiseId, error: eventsResult.error });
    return { ok: false, message: GENERIC_FAILURE };
  }

  const events = eventsResult.rows;

  if (events.length === 0) {
    return {
      ok: false,
      message: "This cruise has no events yet. Extract or add events, then review them.",
      needsReview: true,
    };
  }

  // Decided: no draft until every event is reviewed.
  const unreviewed = events.filter((event) => !event.reviewed).length;
  if (unreviewed > 0) {
    return {
      ok: false,
      message: `${plural(unreviewed, "event still needs", "events still need")} reviewing before the AI can draft a schedule.`,
      needsReview: true,
    };
  }

  // 3. Crew: the whole roster for names in text; only active people on
  //    board can be drafted.
  const crew = crewResult.data ?? [];
  const onBoardIds = new Set((onBoardResult.data ?? []).map((row) => row.crew_member_id));
  const daysOffByMember = groupDaysOffByMember(daysOffResult.data ?? []);

  const onBoard = crew
    .filter((member) => onBoardIds.has(member.id) && member.deactivated_at === null)
    .map((member) => ({
      id: member.id,
      role: member.role,
      crew_group: member.crew_group,
      daysOff: daysOffByMember.get(member.id) ?? [],
    }));

  if (onBoard.length === 0) {
    return {
      ok: false,
      message: "Nobody is on board this cruise yet. Add crew on board before drafting.",
      needsCrew: true,
    };
  }

  // 4. The cruise's calls (the fixed ones are picked from these) and
  //    rotation history, both paged.
  const settings = settingsResult.data;
  const previousCruises = pickPreviousCruises(
    cruises,
    cruise,
    readRotationHistoryCruises(settings?.rotation_history_cruises),
  );
  const previousCruiseIds = previousCruises.map((previous) => previous.id);

  const [assignmentsResult, historyResult] = await Promise.all([
    fetchAllRows((from, to) =>
      supabase
        .from("assignments")
        .select(
          "id, event_id, crew_member_id, call_offset_minutes, status, extracted_events!inner(source_files!inner(cruise_id))",
        )
        .eq("extracted_events.source_files.cruise_id", cruiseId)
        .order("id")
        .range(from, to),
    ),
    previousCruiseIds.length === 0
      ? Promise.resolve({ ok: true as const, rows: [] as RotationHistoryRow[] })
      : fetchAllRows((from, to) =>
          supabase
            .from("rotation_history_counts")
            .select("cruise_id, crew_member_id, title, times")
            .in("cruise_id", previousCruiseIds)
            .order("cruise_id")
            .order("crew_member_id")
            .order("title")
            .range(from, to),
        ),
  ]);

  if (!assignmentsResult.ok || !historyResult.ok) {
    console.error("draftSchedule: assignments/history load failed", {
      cruiseId,
      assignmentsError: assignmentsResult.ok ? null : assignmentsResult.error,
      historyError: historyResult.ok ? null : historyResult.error,
    });
    return { ok: false, message: GENERIC_FAILURE };
  }

  // Accepted calls, plus every call on an event the manager marked Ready.
  const readyEventIds = new Set(
    events.filter((event) => event.crew_ready_at !== null).map((event) => event.id),
  );
  const fixed = pickFixedAssignments(assignmentsResult.rows, readyEventIds);

  // 5. The prompt (pure). Refuse before spending an AI use if there's
  //    nothing left to draft.
  const prompt = buildDraftPrompt({
    cruise,
    guidelines: settings?.guidelines ?? "",
    cruiseNotes: cruise.scheduling_notes,
    events,
    roster: crew.map(({ id, name }) => ({ id, name })),
    onBoard,
    accepted: fixed,
    history: { rows: historyResult.rows, previousCruiseIds },
  });

  if (prompt.draftEventIds.length === 0) {
    return {
      ok: false,
      message:
        "Every event already has accepted crew or is marked Ready. There is nothing left to draft.",
    };
  }

  // 6. The shared daily AI limit, then log this call (it counts even if
  //    the AI fails, as with extraction).
  const { count: recentCallCount, error: recentCallError } = await supabase
    .from("ai_extraction_calls")
    .select("id", { count: "exact", head: true })
    .gte("created_at", extractionWindowStart());

  if (recentCallError) {
    console.error("draftSchedule: rate limit check failed", { cruiseId, recentCallError });
    return { ok: false, message: "Could not check your AI limit. Please try again." };
  }

  if (recentCallCount !== null && recentCallCount >= MAX_DAILY_EXTRACTIONS) {
    return {
      ok: false,
      message: `You've reached the limit of ${MAX_DAILY_EXTRACTIONS} AI uses per day. Try again later.`,
    };
  }

  const { error: logError } = await supabase
    .from("ai_extraction_calls")
    .insert({ kind: "schedule_draft" });

  if (logError) {
    console.error("draftSchedule: call log insert failed", { cruiseId, logError });
    return { ok: false, message: "Could not record this AI use. Please try again." };
  }

  // 7. The AI call. Nothing has been changed yet.
  let responseText: string;
  try {
    const client = createGeminiClientFromEnv();
    responseText = await client.generateJson({
      system: prompt.system,
      user: prompt.user,
      jsonSchema: DRAFT_JSON_SCHEMA,
    });
  } catch (error) {
    console.error("draftSchedule: model call failed", { cruiseId, error });
    if (error instanceof ModelBusyError) {
      return {
        ok: false,
        message: "The AI service is busy right now. Please try again in a minute.",
      };
    }
    return { ok: false, message: "The AI service could not be reached. Please try again." };
  }

  const mapped = mapDraftResponse({
    responseText,
    eventAliases: prompt.eventAliases,
    crewAliases: prompt.crewAliases,
    draftEventIds: prompt.draftEventIds,
  });

  if (!mapped.ok) {
    console.error("draftSchedule: unreadable AI answer", { cruiseId });
    return { ok: false, message: mapped.message };
  }

  // 8. Replace: old drafts on the drafted events go, then the new ones go
  //    in. Fixed events (accepted or Ready) aren't in draftEventIds, so
  //    their calls are untouched; the status filter keeps anything accepted
  //    since step 4.
  for (const eventIds of chunk(prompt.draftEventIds, ID_CHUNK_SIZE)) {
    const { error: deleteError } = await supabase
      .from("assignments")
      .delete()
      .eq("status", "draft")
      .in("event_id", eventIds);

    if (deleteError) {
      console.error("draftSchedule: draft delete failed", { cruiseId, deleteError });
      return {
        ok: false,
        message: "Could not replace the previous draft. Please try again.",
      };
    }
  }

  if (mapped.assignments.length > 0) {
    // status defaults to 'draft', user_id to auth.uid(); ai_reason stays null.
    const { error: insertError } = await supabase
      .from("assignments")
      .insert(mapped.assignments);

    if (insertError) {
      revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");

      // Someone accepted work or deleted an event while the AI was working.
      if (
        insertError.code === UNIQUE_VIOLATION ||
        insertError.code === FOREIGN_KEY_VIOLATION
      ) {
        return {
          ok: false,
          message:
            "The schedule changed while the AI was drafting. Accepted work is unchanged; please run the draft again.",
        };
      }

      console.error("draftSchedule: insert failed", { cruiseId, insertError });
      return {
        ok: false,
        message:
          "The draft could not be saved. Accepted work is unchanged; please run the draft again.",
      };
    }
  }

  revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");

  return {
    ok: true,
    drafted: mapped.assignments.length,
    skipped: mapped.skipped,
    unstaffedEvents: mapped.unstaffedEvents,
  };
}

// 23514 = check_violation: the database's own length rule.
const CHECK_VIOLATION = "23514";

export type SaveSchedulingNotesResult =
  | { ok: true; notes: string | null }
  | { ok: false; message: string };

/** Saves this cruise's notes for the AI drafter (blank clears them). */
export async function saveSchedulingNotes(
  cruiseId: string,
  text: string,
): Promise<SaveSchedulingNotesResult> {
  if (typeof cruiseId !== "string" || !UUID_PATTERN.test(cruiseId)) {
    return { ok: false, message: "Invalid cruise id." };
  }

  const prepared = prepareSchedulingNotes(text);
  if (!prepared.ok) {
    return prepared;
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, message: "Your session has expired. Please sign in again." };
  }

  const { data: updated, error: updateError } = await supabase
    .from("cruises")
    .update({ scheduling_notes: prepared.notes })
    .eq("id", cruiseId)
    .select("id");

  if (updateError) {
    console.error("saveSchedulingNotes: update failed", { cruiseId, updateError });
    if (updateError.code === CHECK_VIOLATION) {
      return { ok: false, message: "These notes are too long to save." };
    }
    return { ok: false, message: "Could not save the notes. Please try again." };
  }

  // RLS hides other accounts' cruises: an update that matches nothing.
  if (!updated || updated.length === 0) {
    return { ok: false, message: "That cruise could not be found." };
  }

  revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
  return { ok: true, notes: prepared.notes };
}

const ACCEPT_FAILURE = "Could not accept the day. Please try again.";

export type AcceptDayInput = {
  cruiseId: string;
  /** YYYY-MM-DD, a day of this cruise. */
  day: string;
  /** Only this person's calls (the person page); omit for everyone. */
  crewMemberId?: string;
  /** The manager has seen the warnings and chose "Accept anyway". */
  acknowledgeWarnings?: boolean;
};

export type AcceptDayResult =
  | { status: "accepted"; accepted: number }
  | { status: "needs_confirm"; warnings: string[] }
  | { status: "blocked"; message: string; problems: string[] }
  | { status: "nothing"; message: string }
  | { status: "error"; message: string };

/**
 * Accepts a day's draft calls, for everyone or one person. Errors block;
 * warnings are returned for confirmation unless already acknowledged.
 * Only calls that are still drafts at the moment of writing are changed.
 */
export async function acceptDay(input: AcceptDayInput): Promise<AcceptDayResult> {
  // 1. Inputs. Server actions can be called with anything, so check shapes.
  if (typeof input !== "object" || input === null) {
    return { status: "error", message: "Invalid request." };
  }

  const { cruiseId, day, crewMemberId } = input;
  const acknowledgeWarnings = input.acknowledgeWarnings === true;

  if (typeof cruiseId !== "string" || !UUID_PATTERN.test(cruiseId)) {
    return { status: "error", message: "Invalid cruise id." };
  }
  if (typeof day !== "string") {
    return { status: "error", message: "Invalid day." };
  }
  if (
    crewMemberId !== undefined &&
    (typeof crewMemberId !== "string" || !UUID_PATTERN.test(crewMemberId))
  ) {
    return { status: "error", message: "Invalid crew member id." };
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { status: "error", message: "Your session has expired. Please sign in again." };
  }

  // 2. The same data and issues the Schedule page shows.
  const loaded = await loadSchedule(supabase, cruiseId);

  if (loaded.status === "not_found") {
    return { status: "error", message: "That cruise could not be found." };
  }
  if (loaded.status === "error") {
    console.error("acceptDay: load failed", { cruiseId, error: loaded.error });
    return { status: "error", message: ACCEPT_FAILURE };
  }

  const { cruise, events, assignments, crew, issues } = loaded.data;

  // listDays only returns real dates, so this also rejects "2026-02-30" etc.
  if (!listDays(cruise.start_date, cruise.end_date).includes(day)) {
    return { status: "error", message: "That day is not part of this cruise." };
  }

  // 3. What would accepting do?
  const plan = planDayAcceptance({ day, crewMemberId, events, assignments, issues });
  const nameById = new Map(crew.map((member) => [member.id, member.name] as const));

  if (plan.kind === "nothing") {
    // Usually a stale page (accepted in another tab): refresh it.
    revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
    return { status: "nothing", message: "There are no draft calls left to accept on this day." };
  }

  if (plan.kind === "blocked") {
    return {
      status: "blocked",
      message: "Fix the problem first, then accept the day.",
      problems: describeIssues(plan.errors, nameById),
    };
  }

  if (plan.kind === "needs_confirm" && !acknowledgeWarnings) {
    return { status: "needs_confirm", warnings: describeIssues(plan.warnings, nameById) };
  }

  // 4. Write. The status filter means a call edited back to draft is fine,
  //    and one already accepted elsewhere is simply not counted.
  let accepted = 0;

  for (const ids of chunk(plan.assignmentIds, ID_CHUNK_SIZE)) {
    const { data: updated, error: updateError } = await supabase
      .from("assignments")
      .update({ status: "accepted" })
      .eq("status", "draft")
      .in("id", ids)
      .select("id");

    if (updateError) {
      console.error("acceptDay: update failed", { cruiseId, day, updateError });
      // Earlier chunks may have saved: refresh so the page shows the truth.
      revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
      return { status: "error", message: ACCEPT_FAILURE };
    }

    accepted += updated?.length ?? 0;
  }

  revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
  return { status: "accepted", accepted };
}