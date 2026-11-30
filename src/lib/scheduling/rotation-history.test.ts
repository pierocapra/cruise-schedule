import { describe, expect, it } from "vitest";

import { buildCrewAliases } from "./crew-names";
import {
  type RotationHistoryRow,
  readRotationHistoryCruises,
  summarizeRotationHistory,
} from "./rotation-history";

// m1 -> C01, m2 -> C02 (sorted ids). m3 is on the roster but not on board.
const crew = [
  { id: "m1", name: "Ana Lopez" },
  { id: "m2", name: "Ben Hart" },
  { id: "m3", name: "Old Timer" },
];
const crewAliases = buildCrewAliases(["m1", "m2"]);
const previousCruiseIds = ["c1", "c2"]; // c1 = last cruise

function summarize(rows: RotationHistoryRow[]): string[] {
  return summarizeRotationHistory({ rows, previousCruiseIds, crew, crewAliases });
}

describe("summarizeRotationHistory", () => {
  it("groups by person with recency labels, newest first", () => {
    expect(
      summarize([
        { cruise_id: "c2", crew_member_id: "m1", title: "Deck party", times: 1 },
        { cruise_id: "c1", crew_member_id: "m1", title: "Dressing room duty", times: 2 },
      ]),
    ).toEqual(["C01 - last cruise: Dressing room duty x2; 2 cruises ago: Deck party x1"]);
  });

  it("merges titles that differ only in case and spacing", () => {
    expect(
      summarize([
        { cruise_id: "c1", crew_member_id: "m1", title: "dressing room duty ", times: 2 },
        { cruise_id: "c1", crew_member_id: "m1", title: "Dressing room duty", times: 1 },
      ]),
    ).toEqual(["C01 - last cruise: Dressing room duty x3"]);
  });

  it("orders titles by count, then by name", () => {
    expect(
      summarize([
        { cruise_id: "c1", crew_member_id: "m1", title: "Deck party", times: 1 },
        { cruise_id: "c1", crew_member_id: "m1", title: "Dressing room duty", times: 3 },
        { cruise_id: "c1", crew_member_id: "m1", title: "Clean up", times: 1 },
      ]),
    ).toEqual(["C01 - last cruise: Dressing room duty x3, Clean up x1, Deck party x1"]);
  });

  it("leaves out people not on board and cruises outside the look-back", () => {
    expect(
      summarize([
        { cruise_id: "c1", crew_member_id: "m3", title: "Deck party", times: 2 },
        { cruise_id: "c9", crew_member_id: "m1", title: "Deck party", times: 2 },
      ]),
    ).toEqual([]);
  });

  it("replaces crew names inside titles", () => {
    expect(
      summarize([
        { cruise_id: "c1", crew_member_id: "m1", title: "Help Ben Hart with costumes", times: 1 },
        { cruise_id: "c1", crew_member_id: "m1", title: "Cover for Old Timer", times: 1 },
      ]),
    ).toEqual([
      "C01 - last cruise: Cover for [not on this cruise] x1, Help [C02] with costumes x1",
    ]);
  });

  it("sorts people by alias", () => {
    expect(
      summarize([
        { cruise_id: "c1", crew_member_id: "m2", title: "Deck party", times: 1 },
        { cruise_id: "c1", crew_member_id: "m1", title: "Deck party", times: 1 },
      ]),
    ).toEqual(["C01 - last cruise: Deck party x1", "C02 - last cruise: Deck party x1"]);
  });
});

describe("readRotationHistoryCruises", () => {
  it("keeps a valid value", () => {
    expect(readRotationHistoryCruises(2)).toBe(2);
    expect(readRotationHistoryCruises(4)).toBe(4);
  });

  it("falls back to the default otherwise", () => {
    for (const value of [0, 5, 2.5, null, undefined, "3"]) {
      expect(readRotationHistoryCruises(value)).toBe(3);
    }
  });
});