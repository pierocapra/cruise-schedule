import { describe, expect, it } from "vitest";

import {
  buildScheduleOverview,
  type AssignmentStatus,
  type DaySummary,
} from "../scheduling/schedule-overview";
import type { AssignmentIssue } from "../scheduling/validate-assignments";
import {
  cruisePosition,
  pickAgendaDays,
  pickHomeCruise,
  pickNextStep,
} from "./home-summary";

const cruise = { id: "a", start_date: "2026-12-28", end_date: "2027-01-03" };

/** Builds real day summaries: one event per entry, with one call or none. */
function daysWith(
  entries: { date: string; call: AssignmentStatus | null }[],
  issues: AssignmentIssue[] = [],
): DaySummary[] {
  return buildScheduleOverview({
    startDate: cruise.start_date,
    endDate: cruise.end_date,
    events: entries.map((entry, i) => ({
      id: `e${i}`,
      title: `Show ${i}`,
      event_date: entry.date,
      start_time: "19:00:00",
      end_time: null,
      ends_next_day: false,
    })),
    assignments: entries.flatMap((entry, i) =>
      entry.call ? [{ id: `a${i}`, event_id: `e${i}`, status: entry.call }] : [],
    ),
    issues,
  }).days;
}

describe("cruisePosition", () => {
  it("counts the days of a cruise that is on, across a year end", () => {
    expect(cruisePosition(cruise, "2026-12-28")).toEqual({
      phase: "current",
      dayNumber: 1,
      totalDays: 7,
    });
    expect(cruisePosition(cruise, "2027-01-03")).toEqual({
      phase: "current",
      dayNumber: 7,
      totalDays: 7,
    });
  });

  it("counts the days until an upcoming cruise", () => {
    expect(cruisePosition(cruise, "2026-12-27")).toEqual({ phase: "upcoming", daysUntil: 1 });
    expect(cruisePosition(cruise, "2026-12-24")).toEqual({ phase: "upcoming", daysUntil: 4 });
  });

  it("is finished the day after the last day", () => {
    expect(cruisePosition(cruise, "2027-01-04")).toEqual({ phase: "finished" });
  });
});

describe("pickHomeCruise", () => {
  const next = { id: "b", start_date: "2027-01-03", end_date: "2027-01-10" };
  const later = { id: "c", start_date: "2027-01-10", end_date: "2027-01-17" };

  it("picks the cruise that is on now", () => {
    expect(pickHomeCruise([later, next, cruise], "2026-12-30")?.id).toBe("a");
  });

  it("picks the starting cruise on a shared turnaround day", () => {
    expect(pickHomeCruise([cruise, next], "2027-01-03")?.id).toBe("b");
  });

  it("picks the next to start when none is on", () => {
    expect(pickHomeCruise([later, next], "2026-12-30")?.id).toBe("b");
  });

  it("falls back to the last to finish", () => {
    expect(pickHomeCruise([cruise, later, next], "2027-02-01")?.id).toBe("c");
  });

  it("returns null with no cruises", () => {
    expect(pickHomeCruise([], "2026-12-30")).toBeNull();
  });
});

describe("pickAgendaDays", () => {
  const dates = (today: string) => pickAgendaDays(daysWith([]), today).map((d) => d.date);

  it("gives today and tomorrow", () => {
    expect(dates("2026-12-30")).toEqual(["2026-12-30", "2026-12-31"]);
  });

  it("gives the first two days before the cruise starts", () => {
    expect(dates("2026-12-01")).toEqual(["2026-12-28", "2026-12-29"]);
  });

  it("gives only today on the last day, and nothing afterwards", () => {
    expect(dates("2027-01-03")).toEqual(["2027-01-03"]);
    expect(dates("2027-01-04")).toEqual([]);
  });
});

describe("pickNextStep", () => {
  const today = "2026-12-30";

  function step(
    days: DaySummary[],
    overrides: Partial<Parameters<typeof pickNextStep>[0]> = {},
  ) {
    return pickNextStep({
      days,
      eventCount: 1,
      unreviewedCount: 0,
      onBoardCount: 5,
      today,
      ...overrides,
    });
  }

  it("asks for the schedule first", () => {
    expect(step(daysWith([]), { eventCount: 0, onBoardCount: 0 })).toEqual({
      kind: "add_schedule",
    });
  });

  it("asks for a review before the crew", () => {
    expect(step(daysWith([]), { unreviewedCount: 12, onBoardCount: 0 })).toEqual({
      kind: "review_events",
      count: 12,
    });
  });

  it("asks for the crew before staffing events", () => {
    const days = daysWith([{ date: "2026-12-31", call: null }]);
    expect(step(days, { onBoardCount: 0 })).toEqual({ kind: "add_crew" });
  });

  it("asks to staff events before accepting drafts", () => {
    const days = daysWith([
      { date: "2026-12-30", call: "draft" },
      { date: "2026-12-31", call: null },
    ]);
    expect(step(days)).toEqual({ kind: "staff_events", count: 1 });
  });

  it("counts a problem that touches two days once", () => {
    const issue: AssignmentIssue = {
      severity: "warning",
      kind: "overlap",
      message: "Overlaps another call",
      crewMemberId: "c1",
      days: ["2026-12-30", "2026-12-31"],
      assignmentIds: ["a0", "a1"],
    };
    const days = daysWith(
      [
        { date: "2026-12-30", call: "draft" },
        { date: "2026-12-31", call: "draft" },
      ],
      [issue],
    );
    expect(step(days)).toEqual({ kind: "fix_problems", count: 1 });
  });

  it("asks to accept the drafts that are left", () => {
    const days = daysWith([
      { date: "2026-12-30", call: "accepted" },
      { date: "2026-12-31", call: "draft" },
    ]);
    expect(step(days)).toEqual({ kind: "accept_drafts", count: 1 });
  });

  it("ignores gaps and drafts on days that have passed", () => {
    const days = daysWith([
      { date: "2026-12-28", call: null },
      { date: "2026-12-29", call: "draft" },
      { date: "2026-12-31", call: "accepted" },
    ]);
    expect(step(days)).toEqual({ kind: "send_schedules", day: "2026-12-31" });
  });

  it("offers the first day of a cruise that hasn't started", () => {
    const days = daysWith([{ date: "2026-12-28", call: "accepted" }]);
    expect(step(days, { today: "2026-12-20" })).toEqual({
      kind: "send_schedules",
      day: "2026-12-28",
    });
  });

  it("suggests the next cruise on the last day and after it", () => {
    const days = daysWith([{ date: "2027-01-03", call: "accepted" }]);
    expect(step(days, { today: "2027-01-03" })).toEqual({ kind: "create_cruise" });
    expect(step(days, { today: "2027-01-04" })).toEqual({ kind: "create_cruise" });
  });
});