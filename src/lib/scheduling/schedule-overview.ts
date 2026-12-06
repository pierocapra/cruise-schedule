import { isRealIsoDate } from "../dates";
import { timeToMinutes } from "./intervals";
import type { AssignmentIssue } from "./validate-assignments";

/** Days shown at once on the overview; longer cruises page by week. */
export const DAYS_PER_PAGE = 7;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type AssignmentStatus = "draft" | "accepted";

/** Worst first: a problem outranks everything, accepted is the all-clear. */
export type EventStatus = "problem" | "no_crew" | "draft" | "ready" | "accepted";

/** A day can also have nothing on it at all. */
export type DayStatus = EventStatus | "no_events";

// The fields the overview needs; the loader maps database rows to these.
export type OverviewEvent = {
  id: string;
  title: string;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  ends_next_day: boolean;
  /** Set when the manager marked the crew as checked; missing = not ready. */
  crew_ready_at?: string | null;
};

export type OverviewAssignment = {
  id: string;
  event_id: string;
  status: AssignmentStatus;
};

export type EventSummary = {
  event: OverviewEvent;
  status: EventStatus;
  crewCount: number;
  draftCount: number;
};

export type DaySummary = {
  date: string;
  status: DayStatus;
  /** Sorted by start time (untimed last), then title. */
  events: EventSummary[];
  draftCount: number;
  /** Open issues touching this day, for the "Accept anyway?" list. */
  issues: AssignmentIssue[];
  /** An open error touches this day: Accept day is blocked. */
  hasError: boolean;
  /** There are drafts to accept and no error in the way. */
  canAccept: boolean;
  /** Accepting is allowed but there are warnings: ask first. */
  acceptNeedsConfirm: boolean;
};

export type ScheduleTotals = {
  accepted: number;
  draft: number;
  /** Open issues; an overlap between two calls counts once. */
  problems: number;
  eventsWithoutCrew: number;
};

export type ScheduleOverview = {
  days: DaySummary[];
  totals: ScheduleTotals;
  /** Events dated outside the cruise: not on the calendar (Review warns about them). */
  eventsOutsideDates: number;
};

/** Every date from start to end, inclusive. Empty for invalid or reversed dates. */
export function listDays(startDate: string, endDate: string): string[] {
  if (!isRealIsoDate(startDate) || !isRealIsoDate(endDate)) return [];

  const days: string[] = [];
  const end = Date.parse(`${endDate}T00:00:00Z`);

  // UTC has no daylight saving, so every day is exactly MS_PER_DAY long.
  for (let time = Date.parse(`${startDate}T00:00:00Z`); time <= end; time += MS_PER_DAY) {
    days.push(new Date(time).toISOString().slice(0, 10));
  }
  return days;
}

/** Pages of DAYS_PER_PAGE days, counted from the cruise's first day. */
export function splitIntoWeeks(days: readonly string[]): string[][] {
  const weeks: string[][] = [];
  for (let i = 0; i < days.length; i += DAYS_PER_PAGE) {
    weeks.push(days.slice(i, i + DAYS_PER_PAGE));
  }
  return weeks;
}

/**
 * Errors are always open: the data is wrong even on accepted work.
 * A warning is open only while one of its calls is still a draft;
 * accepting the calls is the manager saying "I know, it's fine".
 */
export function isOpenIssue(
  issue: AssignmentIssue,
  statusById: ReadonlyMap<string, AssignmentStatus>,
): boolean {
  if (issue.severity === "error") return true;
  return issue.assignmentIds.some((id) => statusById.get(id) === "draft");
}

function startMinutes(event: OverviewEvent): number | null {
  return event.start_time === null ? null : timeToMinutes(event.start_time);
}

export function compareEvents(a: OverviewEvent, b: OverviewEvent): number {
  const aStart = startMinutes(a);
  const bStart = startMinutes(b);

  if (aStart !== bStart) {
    if (aStart === null) return 1;
    if (bStart === null) return -1;
    return aStart - bStart;
  }
  return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

function summarizeEvent(
  event: OverviewEvent,
  assignments: readonly OverviewAssignment[],
  problemAssignmentIds: ReadonlySet<string>,
): EventSummary {
  const draftCount = assignments.filter((a) => a.status === "draft").length;

  let status: EventStatus;
  if (assignments.length === 0) {
    status = "no_crew";
  } else if (assignments.some((a) => problemAssignmentIds.has(a.id))) {
    status = "problem";
  } else if (draftCount > 0) {
    status = event.crew_ready_at ? "ready" : "draft";
  } else {
    status = "accepted";
  }

  return { event, status, crewCount: assignments.length, draftCount };
}

function dayStatus(events: readonly EventSummary[], hasIssues: boolean): DayStatus {
  if (hasIssues) return "problem";
  if (events.length === 0) return "no_events";
  if (events.some((e) => e.status === "no_crew")) return "no_crew";
  if (events.some((e) => e.status === "draft")) return "draft";
  if (events.some((e) => e.status === "ready")) return "ready";
  return "accepted";
}

export function buildScheduleOverview(input: {
  startDate: string;
  endDate: string;
  events: readonly OverviewEvent[];
  assignments: readonly OverviewAssignment[];
  issues: readonly AssignmentIssue[];
}): ScheduleOverview {
  const days = listDays(input.startDate, input.endDate);
  const cruiseDays = new Set(days);

  const statusById = new Map<string, AssignmentStatus>();
  const assignmentsByEvent = new Map<string, OverviewAssignment[]>();
  for (const assignment of input.assignments) {
    statusById.set(assignment.id, assignment.status);

    const list = assignmentsByEvent.get(assignment.event_id);
    if (list) {
      list.push(assignment);
    } else {
      assignmentsByEvent.set(assignment.event_id, [assignment]);
    }
  }

  const openIssues = input.issues.filter((issue) => isOpenIssue(issue, statusById));
  const problemAssignmentIds = new Set(openIssues.flatMap((issue) => issue.assignmentIds));

  const issuesByDay = new Map<string, AssignmentIssue[]>();
  for (const issue of openIssues) {
    for (const day of issue.days) {
      const list = issuesByDay.get(day);
      if (list) {
        list.push(issue);
      } else {
        issuesByDay.set(day, [issue]);
      }
    }
  }

  const eventsByDay = new Map<string, EventSummary[]>();
  let eventsOutsideDates = 0;
  let eventsWithoutCrew = 0;

  for (const event of input.events) {
    if (!cruiseDays.has(event.event_date)) {
      eventsOutsideDates++;
      continue;
    }

    const summary = summarizeEvent(
      event,
      assignmentsByEvent.get(event.id) ?? [],
      problemAssignmentIds,
    );
    if (summary.status === "no_crew") eventsWithoutCrew++;

    const list = eventsByDay.get(event.event_date);
    if (list) {
      list.push(summary);
    } else {
      eventsByDay.set(event.event_date, [summary]);
    }
  }

  const daySummaries = days.map((date): DaySummary => {
    const events = (eventsByDay.get(date) ?? []).sort((a, b) => compareEvents(a.event, b.event));
    const issues = issuesByDay.get(date) ?? [];
    const hasError = issues.some((issue) => issue.severity === "error");
    const hasWarning = issues.some((issue) => issue.severity === "warning");
    const draftCount = events.reduce((sum, e) => sum + e.draftCount, 0);
    const canAccept = draftCount > 0 && !hasError;

    return {
      date,
      status: dayStatus(events, issues.length > 0),
      events,
      draftCount,
      issues,
      hasError,
      canAccept,
      acceptNeedsConfirm: canAccept && hasWarning,
    };
  });

  return {
    days: daySummaries,
    totals: {
      accepted: input.assignments.filter((a) => a.status === "accepted").length,
      draft: input.assignments.filter((a) => a.status === "draft").length,
      problems: openIssues.length,
      eventsWithoutCrew,
    },
    eventsOutsideDates,
  };
}

/**
 * Which week page to show (0-based). A valid ?week= (1-based) wins; otherwise
 * the week containing today, so mid-cruise you land on the current week;
 * otherwise the first.
 */
export function pickWeekIndex(
  weeks: readonly (readonly string[])[],
  requested: string | string[] | undefined,
  today: string,
): number {
  if (typeof requested === "string" && /^\d+$/.test(requested)) {
    const week = Number(requested);
    if (week >= 1 && week <= weeks.length) return week - 1;
  }

  const current = weeks.findIndex((week) => week.includes(today));
  return current === -1 ? 0 : current;
}