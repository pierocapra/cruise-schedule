import { describe, expect, it } from "vitest";

import { describeIssues, planDayAcceptance, type AcceptableAssignment } from "./accept-day";
import type { AssignmentIssue } from "./validate-assignments";

const DAY = "2026-12-01";
const NEXT_DAY = "2026-12-02";

const events = [
  { id: "e1", event_date: DAY },
  { id: "e2", event_date: DAY },
  { id: "e3", event_date: NEXT_DAY },
];

function assignment(
  id: string,
  eventId: string,
  crewMemberId: string,
  status: "draft" | "accepted" = "draft",
): AcceptableAssignment {
  return { id, event_id: eventId, crew_member_id: crewMemberId, status };
}

// Issues are built directly (not through validateAssignments): this file
// only reads them.
function warning(assignmentIds: string[], overrides: Partial<AssignmentIssue> = {}): AssignmentIssue {
  return {
    severity: "warning",
    kind: "day_off",
    message: "Scheduled on a day off",
    crewMemberId: "jade",
    days: [DAY],
    assignmentIds,
    ...overrides,
  };
}

function error(assignmentIds: string[], overrides: Partial<AssignmentIssue> = {}): AssignmentIssue {
  return {
    severity: "error",
    kind: "unreviewed_event",
    message: "The event hasn't been reviewed yet",
    crewMemberId: "jade",
    days: [DAY],
    assignmentIds,
    ...overrides,
  };
}

describe("planDayAcceptance", () => {
  it("returns nothing when the day has no drafts", () => {
    const plan = planDayAcceptance({
      day: DAY,
      events,
      assignments: [assignment("a1", "e1", "jade", "accepted"), assignment("a3", "e3", "jade")],
      issues: [],
    });
    expect(plan).toEqual({ kind: "nothing" });
  });

  it("returns the day's drafts, sorted, when there are no issues", () => {
    const plan = planDayAcceptance({
      day: DAY,
      events,
      assignments: [
        assignment("a2", "e2", "sam"),
        assignment("a1", "e1", "jade"),
        assignment("a0", "e1", "lee", "accepted"),
        assignment("a3", "e3", "jade"),
      ],
      issues: [],
    });
    expect(plan).toEqual({ kind: "ready", assignmentIds: ["a1", "a2"] });
  });

  it("blocks on an open error touching the day, even on an accepted call", () => {
    const blocking = error(["a2"], { crewMemberId: "sam" });
    const plan = planDayAcceptance({
      day: DAY,
      events,
      assignments: [assignment("a1", "e1", "jade"), assignment("a2", "e2", "sam", "accepted")],
      issues: [blocking],
    });
    expect(plan).toEqual({ kind: "blocked", errors: [blocking] });
  });

  it("ignores problems on other days", () => {
    const plan = planDayAcceptance({
      day: DAY,
      events,
      assignments: [assignment("a1", "e1", "jade"), assignment("a3", "e3", "jade")],
      issues: [error(["a3"], { days: [NEXT_DAY] })],
    });
    expect(plan).toEqual({ kind: "ready", assignmentIds: ["a1"] });
  });

  it("asks to confirm open warnings", () => {
    const open = warning(["a1"]);
    const plan = planDayAcceptance({
      day: DAY,
      events,
      assignments: [assignment("a1", "e1", "jade")],
      issues: [open],
    });
    expect(plan).toEqual({ kind: "needs_confirm", warnings: [open], assignmentIds: ["a1"] });
  });

  it("treats a warning whose calls are all accepted as acknowledged", () => {
    const plan = planDayAcceptance({
      day: DAY,
      events,
      assignments: [assignment("a1", "e1", "jade", "accepted"), assignment("a2", "e2", "sam")],
      issues: [warning(["a1"])],
    });
    expect(plan).toEqual({ kind: "ready", assignmentIds: ["a2"] });
  });

  it("lists only the errors when there are errors and warnings", () => {
    const blocking = error(["a2"], { crewMemberId: "sam" });
    const plan = planDayAcceptance({
      day: DAY,
      events,
      assignments: [assignment("a1", "e1", "jade"), assignment("a2", "e2", "sam")],
      issues: [warning(["a1"]), blocking],
    });
    expect(plan).toEqual({ kind: "blocked", errors: [blocking] });
  });

  it("keeps an overlap across midnight open on both days", () => {
    const overlap = warning(["a1", "a3"], {
      kind: "overlap",
      message: "Overlaps another call",
      days: [DAY, NEXT_DAY],
    });
    const plan = planDayAcceptance({
      day: NEXT_DAY,
      events,
      assignments: [assignment("a1", "e1", "jade"), assignment("a3", "e3", "jade")],
      issues: [overlap],
    });
    expect(plan).toEqual({ kind: "needs_confirm", warnings: [overlap], assignmentIds: ["a3"] });
  });

  describe("for one person", () => {
    it("accepts only that person's drafts", () => {
      const plan = planDayAcceptance({
        day: DAY,
        crewMemberId: "jade",
        events,
        assignments: [assignment("a1", "e1", "jade"), assignment("a2", "e2", "sam")],
        issues: [],
      });
      expect(plan).toEqual({ kind: "ready", assignmentIds: ["a1"] });
    });

    it("is not blocked by someone else's error (the whole day is)", () => {
      const input = {
        day: DAY,
        events,
        assignments: [assignment("a1", "e1", "jade"), assignment("a2", "e2", "sam")],
        issues: [error(["a2"], { crewMemberId: "sam" })],
      };
      expect(planDayAcceptance({ ...input, crewMemberId: "jade" })).toEqual({
        kind: "ready",
        assignmentIds: ["a1"],
      });
      expect(planDayAcceptance(input).kind).toBe("blocked");
    });

    it("returns nothing when that person has no drafts that day", () => {
      const plan = planDayAcceptance({
        day: DAY,
        crewMemberId: "jade",
        events,
        assignments: [assignment("a2", "e2", "sam")],
        issues: [],
      });
      expect(plan).toEqual({ kind: "nothing" });
    });
  });
});

describe("describeIssues", () => {
  const names = new Map([
    ["jade", "Jade Smith"],
    ["sam", "Sam Lee"],
  ]);

  it("names the person and the problem, sorted and without repeats", () => {
    const overlap = { kind: "overlap" as const, message: "Overlaps another call" };
    const lines = describeIssues(
      [
        warning(["a2"], { crewMemberId: "sam" }),
        warning(["a1", "a3"], overlap),
        warning(["a1", "a4"], overlap),
      ],
      names,
    );
    expect(lines).toEqual([
      "Jade Smith: Overlaps another call",
      "Sam Lee: Scheduled on a day off",
    ]);
  });

  it("falls back to Unknown person", () => {
    expect(describeIssues([warning(["a1"], { crewMemberId: "gone" })], names)).toEqual([
      "Unknown person: Scheduled on a day off",
    ]);
  });
});