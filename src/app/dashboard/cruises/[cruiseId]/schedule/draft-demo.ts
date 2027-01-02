import { revalidatePath } from "next/cache";

import type { requireUser } from "@/lib/auth";
import { savedDraft } from "@/lib/demo/saved-answers";
import { pickFixedAssignments } from "@/lib/scheduling/draft-fixed";

import type { DraftScheduleResult } from "./actions";
import { loadSchedule } from "./load-schedule";

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

const FAILURE = "Could not draft the schedule. Please try again.";

/**
 * Draft in the demo: the same rules as draftSchedule (every event reviewed,
 * accepted and Ready work untouched, old drafts replaced), but the answer was
 * prepared in advance. No AI call, nothing counted against the daily limit.
 * Called by draftSchedule, which has checked the id and the session.
 */
export async function draftDemoSchedule(
  supabase: Supabase,
  cruiseId: string,
): Promise<DraftScheduleResult> {
  const loaded = await loadSchedule(supabase, cruiseId);

  if (loaded.status === "not_found") {
    return { ok: false, message: "That cruise could not be found." };
  }
  if (loaded.status === "error") {
    console.error("draftDemoSchedule: load failed", { cruiseId, error: loaded.error });
    return { ok: false, message: FAILURE };
  }

  const { events, assignments, crew, onBoardIds, daysOff } = loaded.data;

  // 1. The same conditions as the real draft.
  if (events.length === 0) {
    return {
      ok: false,
      message: "This cruise has no events yet. Extract or add events, then review them.",
      needsReview: true,
    };
  }

  const unreviewed = events.filter((event) => !event.reviewed).length;
  if (unreviewed > 0) {
    return {
      ok: false,
      message: `${unreviewed === 1 ? "1 event still needs" : `${unreviewed} events still need`} reviewing before the AI can draft a schedule.`,
      needsReview: true,
    };
  }

  const available = crew.filter(
    (member) => onBoardIds.has(member.id) && member.deactivated_at === null,
  );
  if (available.length === 0) {
    return {
      ok: false,
      message: "Nobody is on board this cruise yet. Add crew on board before drafting.",
      needsCrew: true,
    };
  }

  // 2. Which events to draft: those without accepted or Ready calls.
  const readyEventIds = new Set(
    events.filter((event) => event.crew_ready_at).map((event) => event.id),
  );
  const fixedEventIds = new Set(
    pickFixedAssignments(assignments, readyEventIds).map((call) => call.event_id),
  );
  const toDraft = events.filter((event) => !fixedEventIds.has(event.id));

  if (toDraft.length === 0) {
    return {
      ok: false,
      message:
        "Every event already has accepted crew or is marked Ready. There is nothing left to draft.",
    };
  }

  const drafted = savedDraft({ events: toDraft, available, daysOff });

  // 3. Replace the old drafts. A demo cruise is small, so no chunks.
  const { error: deleteError } = await supabase
    .from("assignments")
    .delete()
    .eq("status", "draft")
    .in(
      "event_id",
      toDraft.map((event) => event.id),
    );

  if (deleteError) {
    console.error("draftDemoSchedule: delete failed", { cruiseId, deleteError });
    return { ok: false, message: FAILURE };
  }

  if (drafted.length > 0) {
    const { error: insertError } = await supabase.from("assignments").insert(drafted);

    if (insertError) {
      console.error("draftDemoSchedule: insert failed", { cruiseId, insertError });
      revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
      return { ok: false, message: FAILURE };
    }
  }

  revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");

  const staffed = new Set(drafted.map((row) => row.event_id));
  return {
    ok: true,
    drafted: drafted.length,
    skipped: 0,
    unstaffedEvents: toDraft.filter((event) => !staffed.has(event.id)).length,
  };
}