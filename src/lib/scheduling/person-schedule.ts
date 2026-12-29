import { CREW_GROUPS, crewGroupLabel } from "../crew/crew-schema";
import { formatTimes } from "../extraction/event-format";
import { callTime, type CallTime, type CrewProblem } from "./event-crew";
import { coveredMinutes, workingInterval, type Interval } from "./intervals";
import {
  isOpenIssue,
  listDays,
  type AssignmentStatus,
  type OverviewAssignment,
  type OverviewEvent,
} from "./schedule-overview";
import type { AssignmentIssue } from "./validate-assignments";

/** One person's day. No "ready" here: Ready belongs to an event, not a person. */
export type PersonDayStatus = "problem" | "draft" | "accepted" | "day_off" | "no_calls";

export type PersonCall<E extends OverviewEvent = OverviewEvent> = {
  assignmentId: string;
  event: E;
  /** Null when the event has no start time. */
  call: CallTime | null;
  callOffsetMinutes: number;
  status: AssignmentStatus;
  problems: CrewProblem[];
};

export type PersonDay<E extends OverviewEvent = OverviewEvent> = {
  date: string;
  status: PersonDayStatus;
  /** Marked as a day off; they can still have calls on it. */
  dayOff: boolean;
  /** Earliest call first, calls without a time last. */
  calls: PersonCall<E>[];
  /** Working time, with overlapping time counted once. */
  minutes: number;
  draftCount: number;
  /** Open problems touching this day. */
  problemCount: number;
  /** An open error touches this day: Accept day is blocked. */
  hasError: boolean;
};

export type PersonTotals = {
  calls: number;
  /** The sum of the days' minutes, so the page always adds up. */
  minutes: number;
  daysWorked: number;
  /** Days off with no calls: a day off they work counts as worked. */
  daysOff: number;
  /** Calls on events with no start time: not included in minutes. */
  untimedCalls: number;
};

export type PersonSchedule<E extends OverviewEvent = OverviewEvent> = {
  /** Every day of the cruise, including the empty ones. */
  days: PersonDay<E>[];
  totals: PersonTotals;
  /** Calls on events dated outside the cruise: not in days or totals. */
  callsOutsideDates: number;
};

type PersonAssignment = OverviewAssignment & {
  crew_member_id: string;
  call_offset_minutes: number;
};

/** One person's whole cruise, day by day. */
export function buildPersonSchedule<E extends OverviewEvent>(input: {
  crewMemberId: string;
  startDate: string;
  endDate: string;
  events: readonly E[];
  assignments: readonly PersonAssignment[];
  daysOff: ReadonlyMap<string, readonly string[]>;
  issues: readonly AssignmentIssue[];
}): PersonSchedule<E> {
  // 1. Narrow everything down to this person.
  const eventById = new Map(input.events.map((event) => [event.id, event] as const));
  const assignments = input.assignments.filter((a) => a.crew_member_id === input.crewMemberId);
  const issues = input.issues.filter((issue) => issue.crewMemberId === input.crewMemberId);
  const personDaysOff = new Set(input.daysOff.get(input.crewMemberId) ?? []);

  const statusById = new Map(assignments.map((a) => [a.id, a.status] as const));
  const eventByAssignment = new Map<string, E>();
  for (const assignment of assignments) {
    const event = eventById.get(assignment.event_id);
    if (event) eventByAssignment.set(assignment.id, event);
  }

  // 2. Say what an overlap is with, seen from one of its two calls.
  function describe(issue: AssignmentIssue, assignmentId: string): string {
    if (issue.kind !== "overlap") return issue.message;

    const otherId = issue.assignmentIds.find((id) => id !== assignmentId);
    const other = otherId === undefined ? undefined : eventByAssignment.get(otherId);
    if (!other) return issue.message;

    const times = formatTimes(other.start_time, other.end_time, other.ends_next_day);
    return `Overlaps ${other.title} (${times})`;
  }

  // 3. Put each call on its event's date, keeping its interval for sorting and hours.
  type Entry = { call: PersonCall<E>; interval: Interval | null };
  const days = listDays(input.startDate, input.endDate);
  const entriesByDay = new Map<string, Entry[]>(days.map((date) => [date, []]));
  let callsOutsideDates = 0;

  for (const assignment of assignments) {
    const event = eventByAssignment.get(assignment.id);
    if (!event) continue;

    const entries = entriesByDay.get(event.event_date);
    if (!entries) {
      callsOutsideDates++;
      continue;
    }

    entries.push({
      interval: workingInterval(event, assignment.call_offset_minutes),
      call: {
        assignmentId: assignment.id,
        event,
        call: callTime(event.start_time, assignment.call_offset_minutes),
        callOffsetMinutes: assignment.call_offset_minutes,
        status: assignment.status,
        problems: issues
          .filter((issue) => issue.assignmentIds.includes(assignment.id))
          .map((issue) => ({
            message: describe(issue, assignment.id),
            open: isOpenIssue(issue, statusById),
          })),
      },
    });
  }

  // 4. One summary per day of the cruise.
  const openIssues = issues.filter((issue) => isOpenIssue(issue, statusById));

  const personDays = days.map((date): PersonDay<E> => {
    const entries = (entriesByDay.get(date) ?? []).sort(
      (a, b) =>
        // Infinity - Infinity is NaN, so two untimed calls fall through to the title.
        (a.interval?.start ?? Infinity) - (b.interval?.start ?? Infinity) ||
        a.call.event.title.localeCompare(b.call.event.title) ||
        a.call.assignmentId.localeCompare(b.call.assignmentId),
    );
    const calls = entries.map((entry) => entry.call);
    const dayIssues = openIssues.filter((issue) => issue.days.includes(date));
    const draftCount = calls.filter((call) => call.status === "draft").length;
    const dayOff = personDaysOff.has(date);

    let status: PersonDayStatus;
    if (dayIssues.length > 0) {
      status = "problem";
    } else if (calls.length === 0) {
      status = dayOff ? "day_off" : "no_calls";
    } else {
      status = draftCount > 0 ? "draft" : "accepted";
    }

    return {
      date,
      status,
      dayOff,
      calls,
      minutes: coveredMinutes(
        entries.map((entry) => entry.interval).filter((interval) => interval !== null),
      ),
      draftCount,
      problemCount: dayIssues.length,
      hasError: dayIssues.some((issue) => issue.severity === "error"),
    };
  });

  const allCalls = personDays.flatMap((day) => day.calls);

  return {
    days: personDays,
    totals: {
      calls: allCalls.length,
      minutes: personDays.reduce((sum, day) => sum + day.minutes, 0),
      daysWorked: personDays.filter((day) => day.calls.length > 0).length,
      daysOff: personDays.filter((day) => day.dayOff && day.calls.length === 0).length,
      untimedCalls: allCalls.filter((call) => call.call === null).length,
    },
    callsOutsideDates,
  };
}

export type PeopleGroup = { label: string; people: { id: string; name: string }[] };

/**
 * Who the crew member dropdown offers: active people on board, plus anyone
 * else with calls on this cruise (so their calls can be found and fixed),
 * plus the person being viewed. In group order, then by name.
 */
export function listSchedulePeople(input: {
  crew: readonly {
    id: string;
    name: string;
    crew_group: string;
    deactivated_at: string | null;
  }[];
  onBoardIds: ReadonlySet<string>;
  assignments: readonly { crew_member_id: string }[];
  viewingId?: string;
}): PeopleGroup[] {
  const withCalls = new Set(input.assignments.map((a) => a.crew_member_id));

  const listed = input.crew.filter(
    (member) =>
      (input.onBoardIds.has(member.id) && member.deactivated_at === null) ||
      withCalls.has(member.id) ||
      member.id === input.viewingId,
  );

  return CREW_GROUPS.map((group) => ({
    label: crewGroupLabel(group),
    people: listed
      .filter((member) => member.crew_group === group)
      .map(({ id, name }) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  })).filter((group) => group.people.length > 0);
}