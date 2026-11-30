import { describe, expect, it } from "vitest";

import {
  AssignmentIssue,
  isDayBlocked,
  IssueSeverity,
  validateAssignments,
  type ValidatableAssignment,
  type ValidationContext,
} from "./validate-assignments";

let nextId = 0;

function assignment(
  overrides: Partial<Omit<ValidatableAssignment, "event">> & {
    event?: Partial<ValidatableAssignment["event"]>;
  } = {},
): ValidatableAssignment {
  const { event, ...rest } = overrides;
  nextId += 1;
  return {
    id: `a${nextId}`,
    crew_member_id: "jade",
    call_offset_minutes: 0,
    ...rest,
    event: {
      event_date: "2026-12-01",
      start_time: "19:00",
      end_time: "20:00",
      ends_next_day: false,
      reviewed: true,
      ...event,
    },
  };
}

const context: ValidationContext = {
  onBoardIds: new Set(["jade", "tom"]),
  daysOff: new Map([["jade", ["2026-12-03"]]]),
};

describe("validateAssignments", () => {
  it("returns no issues for a clean schedule", () => {
    const issues = validateAssignments(
      [
        assignment(),
        assignment({ event: { start_time: "21:00", end_time: "22:00" } }),
        assignment({ crew_member_id: "tom" }),
      ],
      context,
    );
    expect(issues).toEqual([]);
  });

  it("flags someone who isn't on board", () => {
    const a = assignment({ crew_member_id: "guest" });
    expect(validateAssignments([a], context)).toEqual([
      {
        severity: "error",
        kind: "not_on_cruise",
        message: "Not on board this cruise",
        crewMemberId: "guest",
        days: ["2026-12-01"],
        assignmentIds: [a.id],
      },
    ]);
  });

  it("flags an unreviewed event", () => {
    const a = assignment({ event: { reviewed: false } });
    const issues = validateAssignments([a], context);
    expect(issues.map((issue) => issue.kind)).toEqual(["unreviewed_event"]);
    expect(issues[0].assignmentIds).toEqual([a.id]);
  });

  it("flags work on a day off, for that person only", () => {
    const jade = assignment({ event: { event_date: "2026-12-03" } });
    const tom = assignment({ crew_member_id: "tom", event: { event_date: "2026-12-03" } });
    const issues = validateAssignments([jade, tom], context);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ kind: "day_off", crewMemberId: "jade" });
  });

  it("reports every error an assignment has", () => {
    const a = assignment({ crew_member_id: "guest", event: { reviewed: false } });
    const kinds = validateAssignments([a], context).map((issue) => issue.kind);
    expect(kinds).toEqual(["not_on_cruise", "unreviewed_event"]);
  });

  it("flags overlapping calls as one issue per pair", () => {
    const show = assignment();
    const rehearsal = assignment({ event: { start_time: "19:30", end_time: "21:00" } });
    expect(validateAssignments([show, rehearsal], context)).toEqual([
      {
        severity: "warning",
        kind: "overlap",
        message: "Overlaps another call",
        crewMemberId: "jade",
        days: ["2026-12-01"],
        assignmentIds: [show.id, rehearsal.id],
      },
    ]);
  });

  it("counts the call offset in the overlap", () => {
    const show = assignment();
    // 20:30 start, 30 minutes early = 20:00 call: touching, fine.
    const touching = assignment({
      call_offset_minutes: 30,
      event: { start_time: "20:30", end_time: "21:30" },
    });
    // 20:30 start, 45 minutes early = 19:45 call: overlaps the show.
    const early = assignment({
      call_offset_minutes: 45,
      event: { start_time: "20:30", end_time: "21:30" },
    });
    expect(validateAssignments([show, touching], context)).toEqual([]);
    expect(validateAssignments([show, early], context)).toHaveLength(1);
  });

  it("doesn't compare different people", () => {
    const jade = assignment();
    const tom = assignment({ crew_member_id: "tom" });
    expect(validateAssignments([jade, tom], context)).toEqual([]);
  });

  it("skips events with no start time for overlaps", () => {
    const show = assignment();
    const untimed = assignment({ event: { start_time: null, end_time: null } });
    expect(validateAssignments([show, untimed], context)).toEqual([]);
  });

  it("gives an overlap across midnight both days", () => {
    const lateShow = assignment({
      event: { start_time: "22:00", end_time: "01:00", ends_next_day: true },
    });
    const earlyCall = assignment({
      event: { event_date: "2026-12-02", start_time: "00:30", end_time: "02:00" },
    });
    const [issue] = validateAssignments([lateShow, earlyCall], context);
    expect(issue).toMatchObject({ kind: "overlap", days: ["2026-12-01", "2026-12-02"] });
  });
});

describe("isDayBlocked", () => {
   function makeIssue(
    severity: IssueSeverity,
    crewMemberId: string,
    days: string[],
  ): AssignmentIssue {
    return {
      severity,
      kind: severity === "error" ? "unreviewed_event" : "overlap",
      message: "test",
      crewMemberId,
      days,
      assignmentIds: ["a1"],
    };
  }

  it("blocks only the person and days an error touches", () => {
    const issues = [makeIssue("error", "jade", ["2026-12-01", "2026-12-02"])];

    expect(isDayBlocked(issues, "jade", "2026-12-01")).toBe(true);
    expect(isDayBlocked(issues, "jade", "2026-12-02")).toBe(true);
    expect(isDayBlocked(issues, "jade", "2026-12-03")).toBe(false);
    expect(isDayBlocked(issues, "sam", "2026-12-01")).toBe(false);
  });

  it("never blocks on warnings", () => {
    const issues = [
      makeIssue("warning", "jade", ["2026-12-01"]), // overlap
      makeIssue("warning", "jade", ["2026-12-02"]), // day off
    ];

    expect(isDayBlocked(issues, "jade", "2026-12-01")).toBe(false);
    expect(isDayBlocked(issues, "jade", "2026-12-02")).toBe(false);
  });

  it("is false when there are no issues", () => {
    expect(isDayBlocked([], "jade", "2026-12-01")).toBe(false);
  });
});
