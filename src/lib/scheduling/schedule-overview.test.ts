import { describe, expect, it } from "vitest";

import {
  buildScheduleOverview,
  isOpenIssue,
  listDays,
  splitIntoWeeks,
  type AssignmentStatus,
  type OverviewAssignment,
  type OverviewEvent,
  pickWeekIndex,
} from "./schedule-overview";
import type { AssignmentIssue, IssueSeverity } from "./validate-assignments";

function event(
  id: string,
  date: string,
  start: string | null = "19:00:00",
  title = `Show ${id}`,
): OverviewEvent {
  return { id, title, event_date: date, start_time: start, end_time: null, ends_next_day: false };
}

function assignment(
  id: string,
  eventId: string,
  status: AssignmentStatus = "draft",
): OverviewAssignment {
  return { id, event_id: eventId, status };
}

function issue(
  assignmentIds: string[],
  days: string[],
  severity: IssueSeverity = "error",
): AssignmentIssue {
  return severity === "error"
    ? {
        severity,
        kind: "unreviewed_event",
        message: "The event hasn't been reviewed yet",
        crewMemberId: "c1",
        days,
        assignmentIds,
      }
    : {
        severity,
        kind: "overlap",
        message: "Overlaps another call",
        crewMemberId: "c1",
        days,
        assignmentIds,
      };
}

const cruise = { startDate: "2026-12-01", endDate: "2026-12-03" };

describe("listDays", () => {
  it("lists every day from start to end, inclusive, across a year end", () => {
    expect(listDays("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
  });

  it("handles a one-day cruise", () => {
    expect(listDays("2026-12-01", "2026-12-01")).toEqual(["2026-12-01"]);
  });

  it("returns nothing for reversed or impossible dates", () => {
    expect(listDays("2026-12-05", "2026-12-01")).toEqual([]);
    expect(listDays("2026-02-30", "2026-03-02")).toEqual([]);
  });
});

describe("splitIntoWeeks", () => {
  it("makes pages of 7 from the first day, the last page shorter", () => {
    const weeks = splitIntoWeeks(listDays("2026-12-01", "2026-12-10"));
    expect(weeks).toHaveLength(2);
    expect(weeks[0]).toHaveLength(7);
    expect(weeks[1]).toEqual(["2026-12-08", "2026-12-09", "2026-12-10"]);
  });

  it("makes no pages for no days", () => {
    expect(splitIntoWeeks([])).toEqual([]);
  });
});

describe("buildScheduleOverview", () => {
  it("gives every cruise day a column, including empty days", () => {
    const overview = buildScheduleOverview({ ...cruise, events: [], assignments: [], issues: [] });

    expect(overview.days.map((d) => d.date)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    for (const day of overview.days) {
      expect(day.status).toBe("no_events");
      expect(day.canAccept).toBe(false);
    }
  });

  it("works out each event's status", () => {
    const overview = buildScheduleOverview({
      ...cruise,
      events: [
        event("e1", "2026-12-01", "10:00:00"),
        event("e2", "2026-12-01", "12:00:00"),
        event("e3", "2026-12-01", "14:00:00"),
        event("e4", "2026-12-01", "16:00:00"),
      ],
      assignments: [
        assignment("a1", "e2", "draft"),
        assignment("a2", "e2", "accepted"),
        assignment("a3", "e3", "accepted"),
        assignment("a4", "e4", "accepted"),
      ],
      issues: [issue(["a4"], ["2026-12-01"])],
    });

    const statuses = overview.days[0].events.map((e) => [e.event.id, e.status, e.crewCount]);
    expect(statuses).toEqual([
      ["e1", "no_crew", 0],
      ["e2", "draft", 2],
      ["e3", "accepted", 1],
      ["e4", "problem", 1],
    ]);
  });

  it("sorts a day's events by start time, untimed last, then by title", () => {
    const overview = buildScheduleOverview({
      ...cruise,
      events: [
        event("e1", "2026-12-01", null, "Costume prep"),
        event("e2", "2026-12-01", "21:00:00", "Show B"),
        event("e3", "2026-12-01", "19:30", "Show C"),
        event("e4", "2026-12-01", "21:00:00", "Show A"),
      ],
      assignments: [],
      issues: [],
    });

    expect(overview.days[0].events.map((e) => e.event.id)).toEqual(["e3", "e4", "e2", "e1"]);
  });

  it("ranks day status: problem, then no crew, then draft, then accepted", () => {
    const overview = buildScheduleOverview({
      ...cruise,
      events: [
        event("e1", "2026-12-01"), // no crew
        event("e2", "2026-12-01"), // draft
        event("e3", "2026-12-02"), // accepted
        event("e4", "2026-12-03"), // problem
        event("e5", "2026-12-03"), // no crew
      ],
      assignments: [
        assignment("a1", "e2", "draft"),
        assignment("a2", "e3", "accepted"),
        assignment("a3", "e4", "draft"),
      ],
      issues: [issue(["a3"], ["2026-12-03"])],
    });

    expect(overview.days.map((d) => d.status)).toEqual(["no_crew", "accepted", "problem"]);
  });

  it("marks both days of an overlap across midnight", () => {
    const overview = buildScheduleOverview({
      ...cruise,
      events: [event("e1", "2026-12-01", "23:00:00"), event("e2", "2026-12-02", "00:30:00")],
      assignments: [assignment("a1", "e1"), assignment("a2", "e2")],
      issues: [issue(["a1", "a2"], ["2026-12-01", "2026-12-02"], "warning")],
    });

    expect(overview.days.map((d) => d.status)).toEqual(["problem", "problem", "no_events"]);
    expect(overview.days.map((d) => d.issues.length)).toEqual([1, 1, 0]);
  });

  it("blocks Accept day on errors, not without drafts", () => {
    const overview = buildScheduleOverview({
      ...cruise,
      events: [
        event("e1", "2026-12-01"),
        event("e2", "2026-12-02"),
        event("e3", "2026-12-03"),
      ],
      assignments: [
        assignment("a1", "e1", "draft"), // drafts, no problem: allowed
        assignment("a2", "e2", "accepted"), // nothing left to accept
        assignment("a3", "e3", "draft"), // drafts but an error
      ],
      issues: [issue(["a3"], ["2026-12-03"], "error")],
    });

    expect(overview.days.map((d) => [d.draftCount, d.canAccept, d.hasError])).toEqual([
      [1, true, false],
      [0, false, false],
      [1, false, true],
    ]);
  });

  it("counts totals and leaves events outside the cruise dates off the calendar", () => {
    const overview = buildScheduleOverview({
      ...cruise,
      events: [
        event("e1", "2026-12-01"),
        event("e2", "2026-12-02"),
        event("e3", "2026-12-09"), // outside the cruise
      ],
      assignments: [
        assignment("a1", "e1", "draft"),
        assignment("a2", "e1", "accepted"),
        assignment("a3", "e1", "accepted"),
      ],
      issues: [issue(["a1"], ["2026-12-01"])],
    });

    expect(overview.totals).toEqual({
      accepted: 2,
      draft: 1,
      problems: 1,
      eventsWithoutCrew: 1,
    });
    expect(overview.eventsOutsideDates).toBe(1);
    expect(overview.days.flatMap((d) => d.events.map((e) => e.event.id))).toEqual(["e1", "e2"]);
  });
});

describe("warnings and accepting anyway", () => {
  it("allows Accept day with warnings, but asks first", () => {
    const overview = buildScheduleOverview({
      ...cruise,
      events: [event("e1", "2026-12-01"), event("e2", "2026-12-01", "19:30:00")],
      assignments: [assignment("a1", "e1"), assignment("a2", "e2")],
      issues: [issue(["a1", "a2"], ["2026-12-01"], "warning")],
    });

    const day = overview.days[0];
    expect(day.status).toBe("problem");
    expect(day.canAccept).toBe(true);
    expect(day.acceptNeedsConfirm).toBe(true);
  });

  it("treats a warning on accepted calls as acknowledged", () => {
    const overview = buildScheduleOverview({
      ...cruise,
      events: [event("e1", "2026-12-01"), event("e2", "2026-12-01", "19:30:00")],
      assignments: [assignment("a1", "e1", "accepted"), assignment("a2", "e2", "accepted")],
      issues: [issue(["a1", "a2"], ["2026-12-01"], "warning")],
    });

    const day = overview.days[0];
    expect(day.status).toBe("accepted");
    expect(day.issues).toEqual([]);
    expect(day.events.map((e) => e.status)).toEqual(["accepted", "accepted"]);
    expect(overview.totals.problems).toBe(0);
  });

  it("keeps an error open even on accepted work", () => {
    const statusById = new Map<string, AssignmentStatus>([["a1", "accepted"]]);

    expect(isOpenIssue(issue(["a1"], ["2026-12-01"], "error"), statusById)).toBe(true);
    expect(isOpenIssue(issue(["a1"], ["2026-12-01"], "warning"), statusById)).toBe(false);
  });

  describe("pickWeekIndex", () => {
  const weeks = splitIntoWeeks(listDays("2026-12-01", "2026-12-17")); // 3 pages

  it("uses a valid week number from the URL", () => {
    expect(pickWeekIndex(weeks, "2", "2026-12-01")).toBe(1);
    expect(pickWeekIndex(weeks, "3", "2026-12-01")).toBe(2);
  });

  it("falls back to the week containing today", () => {
    expect(pickWeekIndex(weeks, undefined, "2026-12-09")).toBe(1);
    expect(pickWeekIndex(weeks, "0", "2026-12-16")).toBe(2);
    expect(pickWeekIndex(weeks, "9", "2026-12-16")).toBe(2);
    expect(pickWeekIndex(weeks, ["1", "2"], "2026-12-16")).toBe(2);
    expect(pickWeekIndex(weeks, "abc", "2026-12-16")).toBe(2);
  });

  it("falls back to the first week when today is outside the cruise", () => {
    expect(pickWeekIndex(weeks, undefined, "2027-03-01")).toBe(0);
    expect(pickWeekIndex([], undefined, "2026-12-01")).toBe(0);
  });
});
});