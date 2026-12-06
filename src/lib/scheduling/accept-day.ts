import {
  isOpenIssue,
  type AssignmentStatus,
  type OverviewAssignment,
  type OverviewEvent,
} from "./schedule-overview";
import type { AssignmentIssue } from "./validate-assignments";

/** An assignment as Accept day needs it: the overview's fields plus who it is. */
export type AcceptableAssignment = OverviewAssignment & { crew_member_id: string };

/**
 * What Accept day would do. Checked in this order:
 * nothing to accept, then errors, then warnings.
 */
export type DayAcceptancePlan =
  | { kind: "nothing" }
  | { kind: "blocked"; errors: AssignmentIssue[] }
  | { kind: "needs_confirm"; warnings: AssignmentIssue[]; assignmentIds: string[] }
  | { kind: "ready"; assignmentIds: string[] };

/**
 * Plans accepting one day, for everyone or (with crewMemberId) one person.
 * Uses the same rule as the overview's canAccept / acceptNeedsConfirm:
 * open issues whose days include this day, so the calendar and the server
 * agree. With a person, only that person's issues count.
 */
export function planDayAcceptance(input: {
  day: string;
  crewMemberId?: string;
  events: readonly Pick<OverviewEvent, "id" | "event_date">[];
  assignments: readonly AcceptableAssignment[];
  issues: readonly AssignmentIssue[];
}): DayAcceptancePlan {
  const { day, crewMemberId } = input;

  function inScope(memberId: string): boolean {
    return crewMemberId === undefined || memberId === crewMemberId;
  }

  // 1. The drafts this click would accept.
  const eventIdsOnDay = new Set(
    input.events.filter((event) => event.event_date === day).map((event) => event.id),
  );

  const assignmentIds = input.assignments
    .filter(
      (assignment) =>
        assignment.status === "draft" &&
        eventIdsOnDay.has(assignment.event_id) &&
        inScope(assignment.crew_member_id),
    )
    .map((assignment) => assignment.id)
    .sort();

  if (assignmentIds.length === 0) {
    return { kind: "nothing" };
  }

  // 2. Open issues touching this day (and this person, if given).
  const statusById = new Map<string, AssignmentStatus>(
    input.assignments.map((assignment) => [assignment.id, assignment.status] as const),
  );

  const openIssues = input.issues.filter(
    (issue) =>
      issue.days.includes(day) &&
      inScope(issue.crewMemberId) &&
      isOpenIssue(issue, statusById),
  );

  // 3. Errors win: nothing is accepted until the data is fixed.
  const errors = openIssues.filter((issue) => issue.severity === "error");
  if (errors.length > 0) {
    return { kind: "blocked", errors };
  }

  // 4. Warnings: allowed, but the manager confirms first.
  const warnings = openIssues.filter((issue) => issue.severity === "warning");
  if (warnings.length > 0) {
    return { kind: "needs_confirm", warnings, assignmentIds };
  }

  return { kind: "ready", assignmentIds };
}

/**
 * "Jade Smith: Overlaps another call" lines for the confirm box,
 * without repeats (two overlaps for one person read the same), sorted.
 */
export function describeIssues(
  issues: readonly AssignmentIssue[],
  nameById: ReadonlyMap<string, string>,
): string[] {
  const lines = new Set(
    issues.map(
      (issue) => `${nameById.get(issue.crewMemberId) ?? "Unknown person"}: ${issue.message}`,
    ),
  );
  return [...lines].sort((a, b) => a.localeCompare(b));
}