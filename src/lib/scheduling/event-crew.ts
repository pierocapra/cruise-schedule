import { timeToMinutes } from "./intervals";
import { isOpenIssue, type AssignmentStatus } from "./schedule-overview";
import type { AssignmentIssue } from "./validate-assignments";

const MINUTES_PER_DAY = 24 * 60;

export type CallTime = { time: string; dayBefore: boolean };

/**
 * When someone is called: the event's start time minus their call offset,
 * as HH:MM. A call before midnight for an early-morning event is marked
 * dayBefore. Null when the event has no usable start time.
 */
export function callTime(startTime: string | null, offsetMinutes: number): CallTime | null {
  if (startTime === null) return null;
  const start = timeToMinutes(startTime);
  if (start === null) return null;

  let minutes = start - offsetMinutes;
  const dayBefore = minutes < 0;
  if (dayBefore) minutes += MINUTES_PER_DAY;

  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mins = String(minutes % 60).padStart(2, "0");
  return { time: `${hours}:${mins}`, dayBefore };
}

/** open: still needs attention. Not open: a warning accepted anyway. */
export type CrewProblem = { message: string; open: boolean };

export type EventCrewMember = {
  assignmentId: string;
  crewMemberId: string;
  name: string;
  role: string | null;
  callOffsetMinutes: number;
  call: CallTime | null;
  status: AssignmentStatus;
  problems: CrewProblem[];
};

type CrewEvent = { id: string; start_time: string | null };

type CrewAssignment = {
  id: string;
  event_id: string;
  crew_member_id: string;
  call_offset_minutes: number;
  status: AssignmentStatus;
};

type CrewMember = { id: string; name: string; role: string | null };

/**
 * Who is on each event, earliest call first (then by name), with names,
 * call times and problems. Events with nobody on them are absent.
 */
export function groupCrewByEvent(input: {
  events: readonly CrewEvent[];
  assignments: readonly CrewAssignment[];
  crew: readonly CrewMember[];
  issues: readonly AssignmentIssue[];
}): Map<string, EventCrewMember[]> {
  const startById = new Map(input.events.map((event) => [event.id, event.start_time]));
  const memberById = new Map(input.crew.map((member) => [member.id, member]));
  const statusById = new Map(input.assignments.map((a) => [a.id, a.status]));

  const problemsById = new Map<string, CrewProblem[]>();
  for (const issue of input.issues) {
    const problem = { message: issue.message, open: isOpenIssue(issue, statusById) };
    for (const id of issue.assignmentIds) {
      const list = problemsById.get(id);
      if (list) {
        list.push(problem);
      } else {
        problemsById.set(id, [problem]);
      }
    }
  }

  const byEvent = new Map<string, EventCrewMember[]>();
  for (const assignment of input.assignments) {
    const member = memberById.get(assignment.crew_member_id);
    const row: EventCrewMember = {
      assignmentId: assignment.id,
      crewMemberId: assignment.crew_member_id,
      name: member?.name ?? "Unknown person",
      role: member?.role ?? null,
      callOffsetMinutes: assignment.call_offset_minutes,
      call: callTime(startById.get(assignment.event_id) ?? null, assignment.call_offset_minutes),
      status: assignment.status,
      problems: problemsById.get(assignment.id) ?? [],
    };

    const list = byEvent.get(assignment.event_id);
    if (list) {
      list.push(row);
    } else {
      byEvent.set(assignment.event_id, [row]);
    }
  }

  // Same event, same start: a bigger offset means an earlier call.
  for (const list of byEvent.values()) {
    list.sort(
      (a, b) => b.callOffsetMinutes - a.callOffsetMinutes || a.name.localeCompare(b.name),
    );
  }

  return byEvent;
}