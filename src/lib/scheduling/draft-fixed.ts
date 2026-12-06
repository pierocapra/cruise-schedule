import type { FixedAssignment } from "./draft-prompt";

type AssignmentRow = FixedAssignment & { status: string };

/**
 * What a re-draft keeps exactly as it is: accepted calls, and every call
 * (draft too) on an event the manager marked Ready. The prompt sends these
 * as "Already staffed", so their events are not redrafted.
 */
export function pickFixedAssignments(
  rows: readonly AssignmentRow[],
  readyEventIds: ReadonlySet<string>,
): FixedAssignment[] {
  return rows
    .filter((row) => row.status === "accepted" || readyEventIds.has(row.event_id))
    .map(({ event_id, crew_member_id, call_offset_minutes }) => ({
      event_id,
      crew_member_id,
      call_offset_minutes,
    }));
}