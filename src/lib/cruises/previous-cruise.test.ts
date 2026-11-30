import { describe, expect, it } from "vitest";

import { pickPreviousCruise,pickPreviousCruises } from "./previous-cruise";

const current = { id: "now", start_date: "2026-12-15", end_date: "2026-12-22" };

describe("pickPreviousCruises", () => {
  const current = { id: "now", start_date: "2026-12-10", end_date: "2026-12-17" };
  const cruises = [
    { id: "a", start_date: "2026-11-01", end_date: "2026-11-08" },
    { id: "b", start_date: "2026-11-24", end_date: "2026-12-10" }, // turnaround day
    { id: "c", start_date: "2026-11-15", end_date: "2026-11-22" },
    { id: "later", start_date: "2026-12-20", end_date: "2026-12-27" },
    current,
  ];

  it("returns previous cruises newest first, up to count", () => {
    const ids = pickPreviousCruises(cruises, current, 2).map((c) => c.id);
    expect(ids).toEqual(["b", "c"]);
  });

  it("returns all of them when count is larger", () => {
    const ids = pickPreviousCruises(cruises, current, 4).map((c) => c.id);
    expect(ids).toEqual(["b", "c", "a"]);
  });

  it("returns nothing for a count below 1", () => {
    expect(pickPreviousCruises(cruises, current, 0)).toEqual([]);
  });

  it("puts the later start first when end dates tie", () => {
    const tied = [
      { id: "long", start_date: "2026-11-01", end_date: "2026-12-01" },
      { id: "short", start_date: "2026-11-24", end_date: "2026-12-01" },
    ];
    const ids = pickPreviousCruises(tied, current, 2).map((c) => c.id);
    expect(ids).toEqual(["short", "long"]);
  });
});