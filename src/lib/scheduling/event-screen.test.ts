import { describe, expect, it } from "vitest";

import {listAddableCrew} from "./event-screen";

import {
  callOffsetLabel,
  callOffsetOptions,
  formatDuration,
  neighbourEvents,
} from "./event-screen";
import type { OverviewEvent } from "./schedule-overview";

describe("formatDuration", () => {
  it("uses minutes under an hour, then hours and minutes", () => {
    expect(formatDuration(0)).toBe("0 min");
    expect(formatDuration(30)).toBe("30 min");
    expect(formatDuration(60)).toBe("1 h");
    expect(formatDuration(90)).toBe("1 h 30 min");
    expect(formatDuration(240)).toBe("4 h");
  });
});

describe("callOffsetOptions", () => {
  it("lists the standard steps, smallest first", () => {
    const options = callOffsetOptions();
    expect(options[0]).toBe(0);
    expect(options.at(-1)).toBe(240);
    expect(options).toEqual([...options].sort((a, b) => a - b));
  });

  it("adds an unusual current offset once, in order", () => {
    expect(callOffsetOptions(20).slice(0, 4)).toEqual([0, 15, 20, 30]);
    expect(callOffsetOptions(30).filter((o) => o === 30)).toHaveLength(1);
  });
});

describe("callOffsetLabel", () => {
  it("says 'At the start' for no offset", () => {
    expect(callOffsetLabel(0, "18:30:00")).toBe("At the start (18:30)");
  });

  it("shows the offset and the clock time", () => {
    expect(callOffsetLabel(30, "18:30:00")).toBe("30 min before (18:00)");
    expect(callOffsetLabel(90, "18:30:00")).toBe("1 h 30 min before (17:00)");
  });

  it("marks a call before midnight as the day before", () => {
    expect(callOffsetLabel(45, "00:30:00")).toBe("45 min before (23:45, day before)");
  });

  it("leaves out the clock time when the event has no start", () => {
    expect(callOffsetLabel(30, null)).toBe("30 min before");
  });
});

describe("neighbourEvents", () => {
  function event(id: string, date: string, start: string | null, title = id): OverviewEvent {
    return {
      id,
      title,
      event_date: date,
      start_time: start,
      end_time: null,
      ends_next_day: false,
    };
  }

  // Given out of order on purpose: day 2 first, the untimed event before the timed ones.
  const events = [
    event("d2-show", "2026-12-02", "19:00:00"),
    event("d1-untimed", "2026-12-01", null),
    event("d1-late", "2026-12-01", "21:00:00"),
    event("d1-early", "2026-12-01", "10:00:00"),
  ];

  it("finds the events either side in calendar order", () => {
    expect(neighbourEvents(events, "d1-late")).toEqual({
      previous: events[3], // d1-early
      next: events[1], // d1-untimed: untimed goes last in its day
    });
    expect(neighbourEvents(events, "d1-untimed").next).toBe(events[0]); // into day 2
  });

  it("returns null at either end", () => {
    expect(neighbourEvents(events, "d1-early").previous).toBeNull();
    expect(neighbourEvents(events, "d2-show").next).toBeNull();
  });

  it("returns nulls for an unknown event", () => {
    expect(neighbourEvents(events, "missing")).toEqual({ previous: null, next: null });
  });
  describe("listAddableCrew", () => {
  const DAY = "2026-12-01";

  function ev(id: string, title: string, start: string | null, end: string | null, date = DAY) {
    return { id, title, event_date: date, start_time: start, end_time: end, ends_next_day: false };
  }

  const show = ev("show", "Show", "19:00:00", "20:00:00");
  const events = [
    show,
    ev("matinee", "Matinee", "18:00:00", "19:30:00"),
    ev("duty", "Dressing room duty", "17:30:00", "18:30:00"),
    ev("morning", "Rehearsal", "10:00:00", "11:30:00"),
    ev("tomorrow", "Workshop", "10:00:00", "11:00:00", "2026-12-02"),
  ];

  function member(id: string, crew_group: string, deactivated_at: string | null = null) {
    return { id, name: id[0].toUpperCase() + id.slice(1), role: null, crew_group, deactivated_at };
  }

  const crew = [
    member("jade", "cast"),
    member("ben", "cast"),
    member("ana", "cast"),
    member("lina", "band"),
    member("dev", "tech"),
    member("sam", "tech"),
    member("old", "cast", "2026-11-01T00:00:00Z"),
  ];

  function call(eventId: string, crewMemberId: string, offset = 0) {
    return { event_id: eventId, crew_member_id: crewMemberId, call_offset_minutes: offset };
  }

  const assignments = [
    call("show", "jade", 30),
    call("matinee", "ana"),
    call("duty", "dev"),
    call("morning", "lina"),
    call("tomorrow", "lina"),
  ];

  const base = {
    event: show,
    callOffsetMinutes: 30, // call 18:30
    events,
    assignments,
    crew,
    onBoardIds: new Set(["jade", "ben", "ana", "lina", "dev", "old"]), // not sam
    daysOff: new Map([["ben", [DAY]]]),
  };

  function find(list: ReturnType<typeof listAddableCrew>, id: string) {
    return list.find((m) => m.crewMemberId === id)!;
  }

  it("lists active crew on board who aren't on the event, by group then name", () => {
    const names = listAddableCrew(base).map((m) => m.name);
    expect(names).toEqual(["Ana", "Ben", "Lina", "Dev"]);
  });

  it("reports a clash with another call", () => {
    const ana = find(listAddableCrew(base), "ana");
    expect(ana.clashes.map((c) => c.title)).toEqual(["Matinee"]);
  });

  it("treats touching calls as free, but not an earlier call that overlaps", () => {
    // duty ends 18:30: a call at 18:30 touches it, a call at 18:15 overlaps it.
    expect(find(listAddableCrew(base), "dev").clashes).toEqual([]);
    const earlier = listAddableCrew({ ...base, callOffsetMinutes: 45 });
    expect(find(earlier, "dev").clashes.map((c) => c.title)).toEqual(["Dressing room duty"]);
  });

  it("flags a day off", () => {
    const ben = find(listAddableCrew(base), "ben");
    expect(ben.dayOff).toBe(true);
    expect(ben.clashes).toEqual([]);
  });

  it("adds up only that day's calls", () => {
    const list = listAddableCrew(base);
    expect(find(list, "lina").minutesThatDay).toBe(90); // the workshop is the next day
    expect(find(list, "ben").minutesThatDay).toBe(0);
  });

  it("reports no clashes for an event without a start time", () => {
    const untimed = ev("untimed", "Meeting", null, null);
    const list = listAddableCrew({ ...base, event: untimed, events: [...events, untimed] });
    expect(find(list, "ana").clashes).toEqual([]);
  });
});
});