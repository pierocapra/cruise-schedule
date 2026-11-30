import { describe, expect, it } from "vitest";

import { buildAliases } from "./aliases";
import { buildCrewAliases } from "./crew-names";
import { DRAFT_JSON_SCHEMA, mapDraftResponse } from "./draft-response";

// e1 -> E001, e2 -> E002, e3 -> E003 (e3 is already staffed: not asked for).
const eventAliases = buildAliases(["e1", "e2", "e3"], "E", 3);
// m1 -> C01, m2 -> C02
const crewAliases = buildCrewAliases(["m1", "m2"]);
const draftEventIds = ["e1", "e2"];

function map(answer: unknown) {
  return mapDraftResponse({
    responseText: typeof answer === "string" ? answer : JSON.stringify(answer),
    eventAliases,
    crewAliases,
    draftEventIds,
  });
}

describe("mapDraftResponse", () => {
  it("maps aliases back to ids", () => {
    expect(
      map({
        events: [
          { event: "E001", crew: ["C01", "C02"], call_offset_minutes: 30 },
          { event: "E002", crew: ["C02"], call_offset_minutes: 0 },
        ],
      }),
    ).toEqual({
      ok: true,
      assignments: [
        { event_id: "e1", crew_member_id: "m1", call_offset_minutes: 30 },
        { event_id: "e1", crew_member_id: "m2", call_offset_minutes: 30 },
        { event_id: "e2", crew_member_id: "m2", call_offset_minutes: 0 },
      ],
      skipped: 0,
      unstaffedEvents: 0,
    });
  });

  it("accepts aliases with brackets, spaces or lower case", () => {
    const result = map({
      events: [{ event: " e001 ", crew: ["[c01]"], call_offset_minutes: 15 }],
    });
    expect(result).toMatchObject({
      ok: true,
      assignments: [{ event_id: "e1", crew_member_id: "m1", call_offset_minutes: 15 }],
      skipped: 0,
    });
  });

  it("skips unknown people and people listed twice", () => {
    const result = map({
      events: [{ event: "E001", crew: ["C01", "C09", "C01"], call_offset_minutes: 0 }],
    });
    expect(result).toMatchObject({
      ok: true,
      assignments: [{ event_id: "e1", crew_member_id: "m1" }],
      skipped: 2,
    });
  });

  it("skips whole rows for unknown, fixed or out-of-range events", () => {
    const result = map({
      events: [
        { event: "E099", crew: ["C01"], call_offset_minutes: 0 },
        { event: "E003", crew: ["C01", "C02"], call_offset_minutes: 0 },
        { event: "E001", crew: ["C01"], call_offset_minutes: 300 },
      ],
    });
    expect(result).toEqual({ ok: true, assignments: [], skipped: 4, unstaffedEvents: 2 });
  });

  it("keeps the first row when an event appears twice", () => {
    const result = map({
      events: [
        { event: "E002", crew: ["C01"], call_offset_minutes: 0 },
        { event: "E002", crew: ["C02"], call_offset_minutes: 0 },
      ],
    });
    expect(result).toMatchObject({
      ok: true,
      assignments: [{ event_id: "e2", crew_member_id: "m1" }],
      skipped: 1,
    });
  });

  it("counts malformed rows without losing the rest", () => {
    const result = map({
      events: [
        { event: "E001", crew: "C01", call_offset_minutes: 30 },
        { event: "E002", crew: ["C01"], call_offset_minutes: 2.5 },
        { event: "E002", crew: ["C02"], call_offset_minutes: 10 },
      ],
    });
    expect(result).toEqual({
      ok: true,
      assignments: [{ event_id: "e2", crew_member_id: "m2", call_offset_minutes: 10 }],
      skipped: 2,
      unstaffedEvents: 1,
    });
  });

  it("counts events left without crew", () => {
    const result = map({ events: [{ event: "E001", crew: [], call_offset_minutes: 0 }] });
    expect(result).toEqual({ ok: true, assignments: [], skipped: 0, unstaffedEvents: 2 });
  });

  it("fails only when the whole answer can't be read", () => {
    expect(map("not json")).toMatchObject({ ok: false });
    expect(map({ rows: [] })).toMatchObject({ ok: false });
  });
});

describe("DRAFT_JSON_SCHEMA", () => {
  it("describes an object with an events array", () => {
    expect(DRAFT_JSON_SCHEMA).toMatchObject({
      type: "object",
      properties: { events: { type: "array" } },
    });
  });
});