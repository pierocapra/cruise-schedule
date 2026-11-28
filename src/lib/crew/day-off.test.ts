import { describe, expect, it } from "vitest";

import { checkDayOff, groupDaysOffByMember } from "./day-off";

const cruise = { start_date: "2026-12-01", end_date: "2026-12-07" };

describe("checkDayOff", () => {
  it("accepts the first day, a middle day and the last day", () => {
    expect(checkDayOff("2026-12-01", cruise)).toEqual({ ok: true, day: "2026-12-01" });
    expect(checkDayOff("2026-12-04", cruise)).toEqual({ ok: true, day: "2026-12-04" });
    expect(checkDayOff("2026-12-07", cruise)).toEqual({ ok: true, day: "2026-12-07" });
  });

  it("trims surrounding whitespace", () => {
    expect(checkDayOff("  2026-12-03 ", cruise)).toEqual({ ok: true, day: "2026-12-03" });
  });

  it("accepts a one-day cruise's only day", () => {
    const oneDay = { start_date: "2026-12-01", end_date: "2026-12-01" };
    expect(checkDayOff("2026-12-01", oneDay)).toEqual({ ok: true, day: "2026-12-01" });
  });

  it("rejects days before the start or after the end", () => {
    expect(checkDayOff("2026-11-30", cruise)).toEqual({
      ok: false,
      message: "Days off must fall within the cruise dates.",
    });
    expect(checkDayOff("2026-12-08", cruise)).toEqual({
      ok: false,
      message: "Days off must fall within the cruise dates.",
    });
  });

  it("rejects malformed and rolled-over dates", () => {
    for (const value of ["2026-12-1", "01/12/2026", "2026-02-30", "not a date"]) {
      expect(checkDayOff(value, cruise)).toEqual({
        ok: false,
        message: "Enter a valid date.",
      });
    }
  });

  it("rejects missing values", () => {
    for (const value of [undefined, null, 20261201, "", "   "]) {
      expect(checkDayOff(value, cruise)).toEqual({ ok: false, message: "Choose a date." });
    }
  });
});

describe("groupDaysOffByMember", () => {
  it("groups by crew member and sorts each list by date", () => {
    const grouped = groupDaysOffByMember([
      { crew_member_id: "a", day: "2026-12-05" },
      { crew_member_id: "b", day: "2026-12-02" },
      { crew_member_id: "a", day: "2026-12-01" },
      { crew_member_id: "a", day: "2026-12-03" },
    ]);

    expect(grouped.get("a")).toEqual(["2026-12-01", "2026-12-03", "2026-12-05"]);
    expect(grouped.get("b")).toEqual(["2026-12-02"]);
    expect(grouped.size).toBe(2);
  });

  it("leaves out people with no days off", () => {
    const grouped = groupDaysOffByMember([{ crew_member_id: "a", day: "2026-12-01" }]);
    expect(grouped.has("b")).toBe(false);
  });

  it("returns an empty map for no rows", () => {
    expect(groupDaysOffByMember([]).size).toBe(0);
  });
});