import { describe, expect, it } from "vitest";

import { pickFixedAssignments } from "./draft-fixed";

function row(event_id: string, crew_member_id: string, status: "draft" | "accepted") {
  return { event_id, crew_member_id, call_offset_minutes: 30, status };
}

describe("pickFixedAssignments", () => {
  it("keeps accepted calls, and every call on a Ready event", () => {
    const fixed = pickFixedAssignments(
      [
        row("show", "jade", "accepted"),
        row("show", "ana", "draft"), // show isn't ready: this draft gets redrafted
        row("matinee", "dev", "draft"), // matinee is ready: kept
        row("matinee", "lina", "accepted"),
      ],
      new Set(["matinee"]),
    );

    expect(fixed).toEqual([
      { event_id: "show", crew_member_id: "jade", call_offset_minutes: 30 },
      { event_id: "matinee", crew_member_id: "dev", call_offset_minutes: 30 },
      { event_id: "matinee", crew_member_id: "lina", call_offset_minutes: 30 },
    ]);
  });

  it("keeps nothing when nothing is accepted or ready", () => {
    expect(pickFixedAssignments([row("show", "ana", "draft")], new Set())).toEqual([]);
  });
});