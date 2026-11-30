import { intervalsOverlap, workingInterval, type Interval, type TimedEvent } from "./intervals";

export type IssueKind = "overlap" | "not_on_cruise" | "unreviewed_event" | "day_off";

/**
 * Errors block Accept day: the data is wrong and quick to fix.
 * Warnings are judgement calls: the manager can accept anyway.
 */
export type IssueSeverity = "error" | "warning";

export const ISSUE_SEVERITY: Record<IssueKind, IssueSeverity> = {
  overlap: "warning",
  day_off: "warning",
  not_on_cruise: "error",
  unreviewed_event: "error",
};

export type AssignmentIssue = {
  severity: IssueSeverity;
  kind: IssueKind;
  message: string;
  crewMemberId: string;
  /** The event dates this issue touches; an overlap across midnight has two. */
  days: string[];
  assignmentIds: string[];
};

// The fields the rules need; a schedule row will have all of them.
export type ValidatableAssignment = {
  id: string;
  crew_member_id: string;
  call_offset_minutes: number;
  event: TimedEvent & { reviewed: boolean };
};

export type ValidationContext = {
  /** Crew members in cruise_crew for this cruise. */
  onBoardIds: ReadonlySet<string>;
  /** Days off by crew member, as groupDaysOffByMember returns them. */
  daysOff: ReadonlyMap<string, readonly string[]>;
};

/**
 * Issues for a cruise's assignments. Errors block Accept day for the person
 * and days they touch; warnings only ask for confirmation. Edits always save.
 * Staffing levels are not checked here (decision 13).
 */
export function validateAssignments(
  assignments: readonly ValidatableAssignment[],
  context: ValidationContext,
): AssignmentIssue[] {
  const issues: AssignmentIssue[] = [];

  function single(assignment: ValidatableAssignment, kind: IssueKind, message: string) {
    issues.push({
      severity: ISSUE_SEVERITY[kind],
      kind,
      message,
      crewMemberId: assignment.crew_member_id,
      days: [assignment.event.event_date],
      assignmentIds: [assignment.id],
    });
  }

  // One assignment at a time.
  for (const assignment of assignments) {
    if (!context.onBoardIds.has(assignment.crew_member_id)) {
      single(assignment, "not_on_cruise", "Not on board this cruise");
    }

    if (!assignment.event.reviewed) {
      single(assignment, "unreviewed_event", "The event hasn't been reviewed yet");
    }

    const daysOff = context.daysOff.get(assignment.crew_member_id);
    if (daysOff?.includes(assignment.event.event_date)) {
      single(assignment, "day_off", "Scheduled on a day off");
    }
  }

  // Overlaps: pairs within each person's assignments. Events with no start
  // time can't be placed in time, so they are skipped here.
  const timedByPerson = new Map<string, { assignment: ValidatableAssignment; interval: Interval }[]>();

  for (const assignment of assignments) {
    const interval = workingInterval(assignment.event, assignment.call_offset_minutes);
    if (interval === null) continue;

    const list = timedByPerson.get(assignment.crew_member_id);
    const entry = { assignment, interval };
    if (list) {
      list.push(entry);
    } else {
      timedByPerson.set(assignment.crew_member_id, [entry]);
    }
  }

  for (const [crewMemberId, timed] of timedByPerson) {
    for (let i = 0; i < timed.length; i++) {
      for (let j = i + 1; j < timed.length; j++) {
        const a = timed[i];
        const b = timed[j];
        if (!intervalsOverlap(a.interval, b.interval)) continue;

        issues.push({
          severity: ISSUE_SEVERITY.overlap,
          kind: "overlap",
          message: "Overlaps another call",
          crewMemberId,
          days: [...new Set([a.assignment.event.event_date, b.assignment.event.event_date])].sort(),
          assignmentIds: [a.assignment.id, b.assignment.id],
        });
      }
    }
  }

  return issues;
}

/** True when any error for this person touches this date: Accept day is blocked. */
export function isDayBlocked(
  issues: readonly AssignmentIssue[],
  crewMemberId: string,
  day: string,
): boolean {
  return issues.some(
    (issue) =>
      issue.severity === "error" &&
      issue.crewMemberId === crewMemberId &&
      issue.days.includes(day),
  );
}