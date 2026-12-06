import { describe, expect, it } from "vitest";

import { changesSchedule, type ScheduleFieldValues } from "./event-change";

const stored: ScheduleFieldValues = {
  event_date: "2026-12-17",
  start_time: "18:30:00",
  end_time: "19:45:00",
  ends_next_day: false,
  venue: "Theatre",
  type: "show",
  title: "Broadway Lights",
};

describe("changesSchedule", () => {
  it("is false when nothing about the event changed", () => {
    expect(changesSchedule(stored, { ...stored })).toBe(false);
  });

  it("treats 18:30:00 from the database and 18:30 from an edit as the same", () => {
    expect(
      changesSchedule(stored, { ...stored, start_time: "18:30", end_time: "19:45" }),
    ).toBe(false);
  });

  it("is true when the time changes", () => {
    expect(changesSchedule(stored, { ...stored, start_time: "19:00" })).toBe(true);
  });

  it("is true when the venue is added or removed", () => {
    expect(changesSchedule(stored, { ...stored, venue: null })).toBe(true);
  });
});