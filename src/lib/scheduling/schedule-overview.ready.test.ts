import { describe, expect, it } from "vitest";

import {
  buildScheduleOverview,
  type OverviewAssignment,
  type OverviewEvent,
} from "./schedule-overview";
import type { AssignmentIssue } from "./validate-assignments";

const DAY = "2026-12-01";

function event(id: string, ready: boolean): OverviewEvent {
  return {
    id,
    title: `Event ${id}`,
    event_date: DAY,
    start_time: "19:00:00",
    end_time: "20:00:00",
    ends_next_day: false,
    crew_ready_at: ready ? "2026-11-30T10:00:00Z" : null,
  };
}

function call(id: string, eventId: string, status: "draft" | "accepted" = "draft"): OverviewAssignment {
  return { id, event_id: eventId, status };
}

function overview(
  events: OverviewEvent[],
  assignments: OverviewAssignment[],
  issues: AssignmentIssue[] = [],
) {
  return buildScheduleOverview({ startDate: DAY, endDate: DAY, events, assignments, issues });
}

describe("Ready status", () => {
  it("shows a checked event with drafts as ready", () => {
    const { days } = overview([event("e1", true)], [call("a1", "e1")]);
    expect(days[0].events[0].status).toBe("ready");
  });

  it("shows an unchecked event with drafts as draft", () => {
    const { days } = overview([event("e1", false)], [call("a1", "e1")]);
    expect(days[0].events[0].status).toBe("draft");
  });

  it("lets an open problem outrank ready", () => {
    const warning: AssignmentIssue = {
      severity: "warning",
      kind: "day_off",
      message: "Scheduled on a day off",
      crewMemberId: "jade",
      days: [DAY],
      assignmentIds: ["a1"],
    };
    const { days } = overview([event("e1", true)], [call("a1", "e1")], [warning]);
    expect(days[0].events[0].status).toBe("problem");
  });

  it("shows accepted once every call is accepted, even if marked ready", () => {
    const { days } = overview([event("e1", true)], [call("a1", "e1", "accepted")]);
    expect(days[0].events[0].status).toBe("accepted");
  });

  it("marks the day ready when every event with drafts is ready", () => {
    const { days } = overview(
      [event("e1", true), event("e2", false)],
      [call("a1", "e1"), call("a2", "e2", "accepted")],
    );
    expect(days[0].status).toBe("ready");
  });

  it("keeps the day at draft while any event with drafts isn't ready", () => {
    const { days } = overview(
      [event("e1", true), event("e2", false)],
      [call("a1", "e1"), call("a2", "e2")],
    );
    expect(days[0].status).toBe("draft");
  });

  it("still lets Accept day through on a day that isn't ready", () => {
    const { days } = overview([event("e1", false)], [call("a1", "e1")]);
    expect(days[0].canAccept).toBe(true);
  });
});