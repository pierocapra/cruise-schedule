import { describe, expect, it } from "vitest";

import {
  DEFAULT_DURATION_MINUTES,
  intervalsOverlap,
  timeToMinutes,
  workingInterval,
  type TimedEvent,
} from "./intervals";

function event(overrides: Partial<TimedEvent> = {}): TimedEvent {
  return {
    event_date: "2026-12-01",
    start_time: "19:00",
    end_time: "20:00",
    ends_next_day: false,
    ...overrides,
  };
}

// Absolute minutes at a given date and time, for readable expectations.
function at(date: string, time: string): number {
  const days = Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
  ) / 86_400_000;
  return days * 1440 + (timeToMinutes(time) ?? 0);
}

describe("timeToMinutes", () => {
  it("reads HH:MM and HH:MM:SS", () => {
    expect(timeToMinutes("00:00")).toBe(0);
    expect(timeToMinutes("08:30")).toBe(510);
    expect(timeToMinutes("08:30:00")).toBe(510);
    expect(timeToMinutes("23:59:59")).toBe(1439);
  });

  it("rejects invalid times", () => {
    for (const value of ["24:00", "8:30", "08:60", "08:30:60", "", "noon"]) {
      expect(timeToMinutes(value)).toBeNull();
    }
  });
});

describe("workingInterval", () => {
  it("runs from the start time to the end time with no offset", () => {
    expect(workingInterval(event(), 0)).toEqual({
      start: at("2026-12-01", "19:00"),
      end: at("2026-12-01", "20:00"),
    });
  });

  it("moves only the start back by the call offset", () => {
    expect(workingInterval(event(), 30)).toEqual({
      start: at("2026-12-01", "18:30"),
      end: at("2026-12-01", "20:00"),
    });
  });

  it("reads database times with seconds", () => {
    expect(workingInterval(event({ start_time: "19:00:00", end_time: "20:00:00" }), 0)).toEqual(
      workingInterval(event(), 0),
    );
  });

  it("lets a call fall on the previous evening", () => {
    const interval = workingInterval(event({ start_time: "00:30", end_time: "01:30" }), 60);
    expect(interval?.start).toBe(at("2026-11-30", "23:30"));
  });

  it("ends the next day when ends_next_day is set", () => {
    const interval = workingInterval(
      event({ start_time: "22:00", end_time: "01:00", ends_next_day: true }),
      0,
    );
    expect(interval).toEqual({
      start: at("2026-12-01", "22:00"),
      end: at("2026-12-02", "01:00"),
    });
  });

  it("assumes the default duration when there is no end time", () => {
    const interval = workingInterval(event({ end_time: null }), 0);
    expect(interval).toEqual({
      start: at("2026-12-01", "19:00"),
      end: at("2026-12-01", "19:00") + DEFAULT_DURATION_MINUTES,
    });
  });

  it("returns null when the event can't be placed in time", () => {
    expect(workingInterval(event({ start_time: null }), 0)).toBeNull();
    expect(workingInterval(event({ start_time: "7pm" }), 0)).toBeNull();
    expect(workingInterval(event({ end_time: "late" }), 0)).toBeNull();
    expect(workingInterval(event({ event_date: "2026-02-30" }), 0)).toBeNull();
  });
});

describe("intervalsOverlap", () => {
  const show = { start: 100, end: 200 };

  it("detects overlap, either way round", () => {
    expect(intervalsOverlap(show, { start: 150, end: 250 })).toBe(true);
    expect(intervalsOverlap({ start: 150, end: 250 }, show)).toBe(true);
  });

  it("detects one interval inside another", () => {
    expect(intervalsOverlap(show, { start: 120, end: 180 })).toBe(true);
  });

  it("treats touching intervals as fine", () => {
    expect(intervalsOverlap(show, { start: 200, end: 300 })).toBe(false);
    expect(intervalsOverlap({ start: 0, end: 100 }, show)).toBe(false);
  });

  it("finds a clash across midnight", () => {
    const lateShow = workingInterval(
      event({ start_time: "22:00", end_time: "01:00", ends_next_day: true }),
      0,
    );
    const earlyCall = workingInterval(
      event({ event_date: "2026-12-02", start_time: "00:30", end_time: "02:00" }),
      0,
    );
    expect(lateShow && earlyCall && intervalsOverlap(lateShow, earlyCall)).toBe(true);
  });
});