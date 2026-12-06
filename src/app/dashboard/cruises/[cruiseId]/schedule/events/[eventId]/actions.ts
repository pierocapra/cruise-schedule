"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { isValidCallOffset, suggestCallOffset } from "@/lib/scheduling/call-offset";
import { prepareEventNotes } from "@/lib/extraction/event-notes"; 

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 23505 = unique_violation, 23503 = foreign_key_violation.
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

const GENERIC_FAILURE = "Could not save the change. Please try again.";
const SESSION_EXPIRED = "Your session has expired. Please sign in again.";

export type EventCrewResult = { ok: true } | { ok: false; message: string };

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

/** The signed-in client, or null when the session has expired. */
async function signedInClient(): Promise<Supabase | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.auth.getUser();
  return error || !data.user ? null : supabase;
}

/** The event, only if it belongs to this cruise (events reach it through their source). */
function findEventInCruise(supabase: Supabase, cruiseId: string, eventId: string) {
  return supabase
    .from("extracted_events")
    .select("id, reviewed, source_files!inner(cruise_id)")
    .eq("id", eventId)
    .eq("source_files.cruise_id", cruiseId)
    .maybeSingle();
}

/** The assignment, only if its event belongs to this cruise. */
function findAssignmentInCruise(supabase: Supabase, cruiseId: string, assignmentId: string) {
  return supabase
    .from("assignments")
    .select("id, event_id, call_offset_minutes, extracted_events!inner(source_files!inner(cruise_id))")
    .eq("id", assignmentId)
    .eq("extracted_events.source_files.cruise_id", cruiseId)
    .maybeSingle();
}

/**
 * The event's crew is about to change, so it is no longer "checked as it is".
 * Done BEFORE the change: if this fails, nothing changes.
 */
async function clearEventReady(supabase: Supabase, eventId: string): Promise<boolean> {
  const { error } = await supabase
    .from("extracted_events")
    .update({ crew_ready_at: null })
    .eq("id", eventId)
    .not("crew_ready_at", "is", null);

  if (error) {
    console.error("clearEventReady: update failed", { eventId, error });
    return false;
  }
  return true;
}

function revalidateCruise(cruiseId: string) {
  revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
}

/** Puts an on-board, active person on a reviewed event, as a draft. */
export async function addAssignment(
  cruiseId: string,
  eventId: string,
  crewMemberId: string,
): Promise<EventCrewResult> {
  if (!isUuid(cruiseId) || !isUuid(eventId) || !isUuid(crewMemberId)) {
    return { ok: false, message: "Invalid request." };
  }

  const supabase = await signedInClient();
  if (!supabase) return { ok: false, message: SESSION_EXPIRED };

  const [eventResult, onBoardResult, memberResult, offsetsResult] = await Promise.all([
    findEventInCruise(supabase, cruiseId, eventId),
    supabase
      .from("cruise_crew")
      .select("crew_member_id")
      .eq("cruise_id", cruiseId)
      .eq("crew_member_id", crewMemberId)
      .maybeSingle(),
    supabase.from("crew_members").select("id, deactivated_at").eq("id", crewMemberId).maybeSingle(),
    supabase.from("assignments").select("call_offset_minutes").eq("event_id", eventId),
  ]);

  const loadError =
    eventResult.error ?? onBoardResult.error ?? memberResult.error ?? offsetsResult.error;
  if (loadError) {
    console.error("addAssignment: load failed", { cruiseId, eventId, loadError });
    return { ok: false, message: GENERIC_FAILURE };
  }

  const event = eventResult.data;
  if (!event) {
    return { ok: false, message: "That event could not be found." };
  }
  // These would be errors on the schedule straight away: refuse instead.
  if (!event.reviewed) {
    return { ok: false, message: "Review this event before adding crew to it." };
  }
  if (!onBoardResult.data || !memberResult.data || memberResult.data.deactivated_at !== null) {
    return { ok: false, message: "Only active crew on board this cruise can be added." };
  }

  const offset = suggestCallOffset(
    (offsetsResult.data ?? []).map((row) => row.call_offset_minutes),
  );

  if (!(await clearEventReady(supabase, eventId))) {
    return { ok: false, message: GENERIC_FAILURE };
  }

  // status defaults to 'draft', user_id to auth.uid().
  const { error: insertError } = await supabase.from("assignments").insert({
    event_id: eventId,
    crew_member_id: crewMemberId,
    call_offset_minutes: offset,
  });

  if (insertError) {
    revalidateCruise(cruiseId);
    if (insertError.code === UNIQUE_VIOLATION) {
      return { ok: false, message: "This person is already on this event." };
    }
    if (insertError.code === FOREIGN_KEY_VIOLATION) {
      return { ok: false, message: "This event or person no longer exists." };
    }
    console.error("addAssignment: insert failed", { cruiseId, eventId, insertError });
    return { ok: false, message: GENERIC_FAILURE };
  }

  revalidateCruise(cruiseId);
  return { ok: true };
}

/** Changes a call time. The call becomes a draft again, even if it was accepted. */
export async function updateCallTime(
  cruiseId: string,
  assignmentId: string,
  offsetMinutes: number,
): Promise<EventCrewResult> {
  if (!isUuid(cruiseId) || !isUuid(assignmentId)) {
    return { ok: false, message: "Invalid request." };
  }
  if (!isValidCallOffset(offsetMinutes)) {
    return { ok: false, message: "Choose a call time up to 4 hours before the start." };
  }

  const supabase = await signedInClient();
  if (!supabase) return { ok: false, message: SESSION_EXPIRED };

  const { data: assignment, error: findError } = await findAssignmentInCruise(
    supabase,
    cruiseId,
    assignmentId,
  );
  if (findError) {
    console.error("updateCallTime: load failed", { cruiseId, assignmentId, findError });
    return { ok: false, message: GENERIC_FAILURE };
  }
  if (!assignment) {
    revalidateCruise(cruiseId);
    return { ok: false, message: "That call no longer exists." };
  }

  // Same time chosen again: nothing to change, and an accepted call stays accepted.
  if (assignment.call_offset_minutes === offsetMinutes) {
    return { ok: true };
  }

  if (!(await clearEventReady(supabase, assignment.event_id))) {
    return { ok: false, message: GENERIC_FAILURE };
  }

  const { data: updated, error: updateError } = await supabase
    .from("assignments")
    .update({ call_offset_minutes: offsetMinutes, status: "draft" })
    .eq("id", assignmentId)
    .select("id");

  if (updateError) {
    console.error("updateCallTime: update failed", { cruiseId, assignmentId, updateError });
    return { ok: false, message: GENERIC_FAILURE };
  }

  revalidateCruise(cruiseId);
  if (!updated || updated.length === 0) {
    return { ok: false, message: "That call no longer exists." };
  }
  return { ok: true };
}

/** Takes someone off an event (accepted calls too: the manager decides). */
export async function removeAssignment(
  cruiseId: string,
  assignmentId: string,
): Promise<EventCrewResult> {
  if (!isUuid(cruiseId) || !isUuid(assignmentId)) {
    return { ok: false, message: "Invalid request." };
  }

  const supabase = await signedInClient();
  if (!supabase) return { ok: false, message: SESSION_EXPIRED };

  const { data: assignment, error: findError } = await findAssignmentInCruise(
    supabase,
    cruiseId,
    assignmentId,
  );
  if (findError) {
    console.error("removeAssignment: load failed", { cruiseId, assignmentId, findError });
    return { ok: false, message: GENERIC_FAILURE };
  }
  // Already gone (another tab): the result the manager wanted.
  if (!assignment) {
    revalidateCruise(cruiseId);
    return { ok: true };
  }

  if (!(await clearEventReady(supabase, assignment.event_id))) {
    return { ok: false, message: GENERIC_FAILURE };
  }

  const { error: deleteError } = await supabase.from("assignments").delete().eq("id", assignmentId);

  if (deleteError) {
    console.error("removeAssignment: delete failed", { cruiseId, assignmentId, deleteError });
    return { ok: false, message: GENERIC_FAILURE };
  }

  revalidateCruise(cruiseId);
  return { ok: true };
}

/** Mark ready (ready = true) or Unmark (false). Doesn't change any call. */
export async function setEventReady(
  cruiseId: string,
  eventId: string,
  ready: boolean,
): Promise<EventCrewResult> {
  if (!isUuid(cruiseId) || !isUuid(eventId) || typeof ready !== "boolean") {
    return { ok: false, message: "Invalid request." };
  }

  const supabase = await signedInClient();
  if (!supabase) return { ok: false, message: SESSION_EXPIRED };

  const { data: event, error: findError } = await findEventInCruise(supabase, cruiseId, eventId);
  if (findError) {
    console.error("setEventReady: load failed", { cruiseId, eventId, findError });
    return { ok: false, message: GENERIC_FAILURE };
  }
  if (!event) {
    return { ok: false, message: "That event could not be found." };
  }

  const { error: updateError } = await supabase
    .from("extracted_events")
    .update({ crew_ready_at: ready ? new Date().toISOString() : null })
    .eq("id", eventId);

  if (updateError) {
    console.error("setEventReady: update failed", { cruiseId, eventId, updateError });
    return { ok: false, message: GENERIC_FAILURE };
  }

  revalidateCruise(cruiseId);
  return { ok: true };
}

// 23514 = check_violation: the database's own length rule.
const CHECK_VIOLATION = "23514";

/**
 * Saves only the event's notes. Nothing else changes: calls stay as they
 * are, the event stays reviewed, Ready stays set.
 */
export async function updateEventNotes(
  cruiseId: string,
  eventId: string,
  text: string,
): Promise<EventCrewResult> {
  if (!isUuid(cruiseId) || !isUuid(eventId)) {
    return { ok: false, message: "Invalid request." };
  }

  const prepared = prepareEventNotes(text);
  if (!prepared.ok) return prepared;

  const supabase = await signedInClient();
  if (!supabase) return { ok: false, message: SESSION_EXPIRED };

  const { data: event, error: findError } = await findEventInCruise(supabase, cruiseId, eventId);
  if (findError) {
    console.error("updateEventNotes: load failed", { cruiseId, eventId, findError });
    return { ok: false, message: GENERIC_FAILURE };
  }
  if (!event) {
    return { ok: false, message: "That event could not be found." };
  }

  const { error: updateError } = await supabase
    .from("extracted_events")
    .update({ notes: prepared.notes })
    .eq("id", eventId);

  if (updateError) {
    console.error("updateEventNotes: update failed", { cruiseId, eventId, updateError });
    if (updateError.code === CHECK_VIOLATION) {
      return { ok: false, message: "These notes are too long to save." };
    }
    return { ok: false, message: GENERIC_FAILURE };
  }

  revalidateCruise(cruiseId);
  return { ok: true };
}