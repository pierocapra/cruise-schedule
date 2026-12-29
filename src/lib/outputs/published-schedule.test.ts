import { describe, expect, it } from "vitest";

import { buildPublishedSchedule, pickOutputDay } from "./published-schedule";

const DAY_1 = "2027-01-04";
const DAY_2 = "2027-01-05";
const DAY_3 = "2027-01-06";

function event(id: string, date: string, start: string | null, notes: string | null = null) {
  return {
    id,
    title: `Event ${id}`,
    event_date: date,
    start_time: start,
    end_time: null,
    ends_next_day: false,
    venue: "Theatre",
    notes,
  };
}

function call(
  eventId: string,
  person: string,
  status: "draft" | "accepted" = "accepted",
  offset = 0,
) {
  return {
    id: `${eventId}-${person}`,
    event_id: eventId,
    crew_member_id: person,
    call_offset_minutes: offset,
    status,
  };
}

function member(id: string, name: string, group: string) {
  return { id, name, crew_group: group, deactivated_at: null };
}

const crew = [
  member("tom", "Tom", "tech"),
  member("marco", "Marco", "band"),
  member("jade", "Jade", "cast"),
];

function build(
  days: string[],
  events: ReturnType<typeof event>[],
  assignments: ReturnType<typeof call>[],
  daysOff: Record<string, string[]> = {},
) {
  return buildPublishedSchedule({
    days,
    events,
    assignments,
    crew,
    onBoardIds: new Set(["tom", "marco", "jade"]),
    daysOff: new Map(Object.entries(daysOff)),
  });
}

describe("buildPublishedSchedule", () => {
  it("publishes accepted calls only and counts the drafts", () => {
    const [day] = build(
      [DAY_1],
      [event("a", DAY_1, "18:00")],
      [call("a", "jade"), call("a", "tom", "draft")],
    );

    expect(day.events[0].crew.map((c) => c.name)).toEqual(["Jade"]);
    expect(day.draftCount).toBe(1);
    expect(day.people.map((p) => [p.name, p.calls.length, p.draftCount])).toEqual([
      ["Jade", 1, 0],
      ["Marco", 0, 0],
      ["Tom", 0, 1],
    ]);
  });

  it("leaves events without an accepted call off the sheet, and says which", () => {
    const [day] = build(
      [DAY_1],
      [event("a", DAY_1, "10:00"), event("b", DAY_1, "12:00"), event("c", DAY_1, "14:00")],
      [call("a", "jade"), call("b", "jade", "draft")],
    );

    expect(day.events.map((e) => e.event.id)).toEqual(["a"]);
    expect(day.eventsLeftOut.map((e) => e.id)).toEqual(["b", "c"]);
  });

  it("sorts events by start, and each event's crew by call time then name", () => {
    const [day] = build(
      [DAY_1],
      [event("late", DAY_1, "20:00"), event("early", DAY_1, "09:00")],
      [
        call("early", "jade"),
        call("late", "tom"),
        call("late", "marco"),
        call("late", "jade", "accepted", 45),
      ],
    );

    expect(day.events.map((e) => e.event.id)).toEqual(["early", "late"]);
    expect(day.events[1].crew.map((c) => [c.name, c.call?.time])).toEqual([
      ["Jade", "19:15"],
      ["Marco", "20:00"],
      ["Tom", "20:00"],
    ]);
  });

  it("sorts a person's calls by call time, untimed last, and keeps the notes", () => {
    const [day] = build(
      [DAY_1],
      [
        event("untimed", DAY_1, null),
        event("a", DAY_1, "18:00"),
        event("b", DAY_1, "19:00", "Character shoes"),
      ],
      [call("untimed", "jade"), call("a", "jade"), call("b", "jade", "accepted", 90)],
    );
    const jade = day.people[0];

    expect(jade.calls.map((c) => c.event.id)).toEqual(["b", "a", "untimed"]);
    expect(jade.calls[0]).toMatchObject({
      call: { time: "17:30", dayBefore: false },
      event: { notes: "Character shoes", venue: "Theatre" },
    });
    expect(jade.calls[2].call).toBeNull();
  });

  it("lists everyone every day, with days off", () => {
    const days = build([DAY_1, DAY_2], [event("a", DAY_2, "18:00")], [call("a", "jade")], {
      marco: [DAY_2],
    });

    expect(days.map((day) => day.date)).toEqual([DAY_1, DAY_2]);
    expect(days.map((day) => day.people.length)).toEqual([3, 3]);
    expect(days[1].people.map((p) => [p.groupLabel, p.dayOff])).toEqual([
      ["Cast", false],
      ["Band", true],
      ["Technicians", false],
    ]);
  });
});

describe("pickOutputDay", () => {
  const days = [DAY_1, DAY_2, DAY_3];

  it("opens on tomorrow", () => {
    expect(pickOutputDay(days, undefined, DAY_1)).toBe(DAY_2);
  });

  it("opens on the first day before the cruise, and the last day at the end", () => {
    expect(pickOutputDay(days, undefined, "2026-12-29")).toBe(DAY_1);
    expect(pickOutputDay(days, undefined, DAY_3)).toBe(DAY_3);
    expect(pickOutputDay(days, undefined, "2027-02-01")).toBe(DAY_3);
  });

  it("uses a requested day only if it is part of the cruise", () => {
    expect(pickOutputDay(days, DAY_3, DAY_1)).toBe(DAY_3);
    expect(pickOutputDay(days, "2030-01-01", DAY_1)).toBe(DAY_2);
    expect(pickOutputDay(days, ["x"], DAY_1)).toBe(DAY_2);
  });

  it("returns null when the cruise has no days", () => {
    expect(pickOutputDay([], undefined, DAY_1)).toBeNull();
  });
});