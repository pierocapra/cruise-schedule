import { describe, expect, it } from "vitest";

import { callTime, groupCrewByEvent } from "./event-crew";
import type { AssignmentIssue } from "./validate-assignments";

describe("callTime", () => {
  it("subtracts the offset from the start time", () => {
    expect(callTime("19:30:00", 45)).toEqual({ time: "18:45", dayBefore: false });
  });

  it("is the start time when there is no offset", () => {
    expect(callTime("19:30", 0)).toEqual({ time: "19:30", dayBefore: false });
  });

  it("wraps to the day before for an early-morning event", () => {
    expect(callTime("00:30", 60)).toEqual({ time: "23:30", dayBefore: true });
  });

  it("is null without a usable start time", () => {
    expect(callTime(null, 30)).toBeNull();
    expect(callTime("25:00", 30)).toBeNull();
  });
});

describe("groupCrewByEvent", () => {
  const events = [
    { id: "e1", start_time: "19:00:00" },
    { id: "e2", start_time: null },
  ];
  const crew = [
    { id: "jade", name: "Jade Smith", role: "Dancer" },
    { id: "sam", name: "Sam Lee", role: "Sound" },
    { id: "ana", name: "Ana Ruiz", role: "Singer" },
  ];

  it("groups by event, earliest call first, then by name", () => {
    const byEvent = groupCrewByEvent({
      events,
      crew,
      issues: [],
      assignments: [
        { id: "a1", event_id: "e1", crew_member_id: "sam", call_offset_minutes: 30, status: "draft" },
        { id: "a2", event_id: "e1", crew_member_id: "jade", call_offset_minutes: 60, status: "draft" },
        { id: "a3", event_id: "e1", crew_member_id: "ana", call_offset_minutes: 30, status: "accepted" },
        { id: "a4", event_id: "e2", crew_member_id: "jade", call_offset_minutes: 0, status: "draft" },
      ],
    });

    expect(byEvent.get("e1")?.map((m) => [m.name, m.call?.time])).toEqual([
      ["Jade Smith", "18:00"],
      ["Ana Ruiz", "18:30"],
      ["Sam Lee", "18:30"],
    ]);
    expect(byEvent.get("e2")?.[0].call).toBeNull();
  });

  it("marks open problems and warnings accepted anyway", () => {
    const issues: AssignmentIssue[] = [
      {
        severity: "warning",
        kind: "day_off",
        message: "Scheduled on a day off",
        crewMemberId: "jade",
        days: ["2026-12-01"],
        assignmentIds: ["a1"],
      },
      {
        severity: "warning",
        kind: "day_off",
        message: "Scheduled on a day off",
        crewMemberId: "sam",
        days: ["2026-12-01"],
        assignmentIds: ["a2"],
      },
      {
        severity: "error",
        kind: "unreviewed_event",
        message: "The event hasn't been reviewed yet",
        crewMemberId: "sam",
        days: ["2026-12-01"],
        assignmentIds: ["a2"],
      },
    ];

    const byEvent = groupCrewByEvent({
      events,
      crew,
      issues,
      assignments: [
        { id: "a1", event_id: "e1", crew_member_id: "jade", call_offset_minutes: 0, status: "draft" },
        { id: "a2", event_id: "e1", crew_member_id: "sam", call_offset_minutes: 0, status: "accepted" },
      ],
    });

    const [jade, sam] = byEvent.get("e1") ?? [];
    expect(jade.problems).toEqual([{ message: "Scheduled on a day off", open: true }]);
    expect(sam.problems).toEqual([
      { message: "Scheduled on a day off", open: false },
      { message: "The event hasn't been reviewed yet", open: true },
    ]);
  });

  it("names people missing from the roster as unknown", () => {
    const byEvent = groupCrewByEvent({
      events,
      crew: [],
      issues: [],
      assignments: [
        { id: "a1", event_id: "e1", crew_member_id: "gone", call_offset_minutes: 0, status: "draft" },
      ],
    });

    expect(byEvent.get("e1")?.[0]).toMatchObject({ name: "Unknown person", role: null });
  });
});