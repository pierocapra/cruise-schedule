import { describe, expect, it } from "vitest";

import { planDayAcceptance } from "./accept-day";
import { coveredMinutes } from "./intervals";
import { buildPersonSchedule } from "./person-schedule";
import { validateAssignments } from "./validate-assignments";

const DAY_1 = "2026-12-01";
const DAY_2 = "2026-12-02";
const DAY_3 = "2026-12-03";

function event(
  id: string,
  date: string,
  start: string | null,
  end: string | null,
  extra: { reviewed?: boolean; ends_next_day?: boolean } = {},
) {
  return {
    id,
    title: `Event ${id}`,
    event_date: date,
    start_time: start,
    end_time: end,
    ends_next_day: false,
    reviewed: true,
    ...extra,
  };
}

function call(
  id: string,
  eventId: string,
  person = "jade",
  status: "draft" | "accepted" = "draft",
  offset = 0,
) {
  return {
    id,
    event_id: eventId,
    crew_member_id: person,
    call_offset_minutes: offset,
    status,
  };
}

// Runs the real validator, so these tests see the issues the page will see.
function build(
  events: ReturnType<typeof event>[],
  assignments: ReturnType<typeof call>[],
  daysOff: Record<string, string[]> = {},
) {
  const daysOffMap = new Map(Object.entries(daysOff));
  const eventById = new Map(events.map((e) => [e.id, e]));
  const issues = validateAssignments(
    assignments.map((a) => ({ ...a, event: eventById.get(a.event_id)! })),
    { onBoardIds: new Set(["jade", "sam"]), daysOff: daysOffMap },
  );
  const schedule = buildPersonSchedule({
    crewMemberId: "jade",
    startDate: DAY_1,
    endDate: DAY_3,
    events,
    assignments,
    daysOff: daysOffMap,
    issues,
  });
  return { schedule, issues };
}

describe("coveredMinutes", () => {
  it("adds separate intervals and counts shared time once", () => {
    expect(coveredMinutes([])).toBe(0);
    expect(coveredMinutes([{ start: 100, end: 160 }, { start: 0, end: 60 }])).toBe(120);
    expect(coveredMinutes([{ start: 0, end: 90 }, { start: 30, end: 120 }])).toBe(120);
    expect(coveredMinutes([{ start: 0, end: 120 }, { start: 30, end: 60 }])).toBe(120);
  });
});

describe("buildPersonSchedule", () => {
  it("lists every day of the cruise and only this person's calls", () => {
    const { schedule } = build(
      [event("a", DAY_1, "18:00", "19:00")],
      [call("1", "a"), call("2", "a", "sam")],
      { jade: [DAY_2] },
    );

    expect(schedule.days.map((d) => [d.date, d.status, d.calls.length])).toEqual([
      [DAY_1, "draft", 1],
      [DAY_2, "day_off", 0],
      [DAY_3, "no_calls", 0],
    ]);
  });

  it("sorts by call time, not event start, with untimed calls last", () => {
    const { schedule } = build(
      [
        event("untimed", DAY_1, null, null),
        event("early", DAY_1, "18:00", "18:30"),
        event("late", DAY_1, "19:00", "20:00"),
      ],
      [call("1", "untimed"), call("2", "early"), call("3", "late", "jade", "draft", 90)],
    );

    expect(schedule.days[0].calls.map((c) => c.event.id)).toEqual(["late", "early", "untimed"]);
    expect(schedule.days[0].calls[0].call).toEqual({ time: "17:30", dayBefore: false });
  });

  it("totals calls, hours from the call time, and days", () => {
    const { schedule } = build(
      [
        event("a", DAY_1, "18:00", "19:00"),
        event("b", DAY_1, null, null),
        event("c", DAY_3, "23:00", "01:00", { ends_next_day: true }),
      ],
      [call("1", "a", "jade", "accepted", 30), call("2", "b"), call("3", "c")],
      { jade: [DAY_2] },
    );

    expect(schedule.totals).toEqual({
      calls: 3,
      minutes: 90 + 120,
      daysWorked: 2,
      daysOff: 1,
      untimedCalls: 1,
    });
  });

  it("is accepted only when every call that day is", () => {
    const events = [event("a", DAY_1, "10:00", "11:00"), event("b", DAY_1, "12:00", "13:00")];

    const mixed = build(events, [call("1", "a", "jade", "accepted"), call("2", "b")]).schedule;
    expect(mixed.days[0]).toMatchObject({ status: "draft", draftCount: 1 });

    const done = build(events, [
      call("1", "a", "jade", "accepted"),
      call("2", "b", "jade", "accepted"),
    ]).schedule;
    expect(done.days[0]).toMatchObject({ status: "accepted", draftCount: 0 });
  });

  it("names the other event in an overlap and counts the shared time once", () => {
    const { schedule } = build(
      [event("a", DAY_1, "15:30", "17:00"), event("b", DAY_1, "16:00", "17:30")],
      [call("1", "a"), call("2", "b")],
    );
    const [day] = schedule.days;

    expect(day).toMatchObject({
      status: "problem",
      problemCount: 1,
      hasError: false,
      minutes: 120,
    });
    expect(day.calls.map((c) => c.problems)).toEqual([
      [{ message: "Overlaps Event b (16:00–17:30)", open: true }],
      [{ message: "Overlaps Event a (15:30–17:00)", open: true }],
    ]);
  });

  it("shows a worked day off as a problem until accepted, and counts it as worked", () => {
    const events = [event("a", DAY_1, "10:00", "11:00")];
    const daysOff = { jade: [DAY_1] };

    const draft = build(events, [call("1", "a")], daysOff).schedule;
    expect(draft.days[0]).toMatchObject({ status: "problem", dayOff: true });
    expect(draft.totals).toMatchObject({ daysWorked: 1, daysOff: 0 });

    const accepted = build(events, [call("1", "a", "jade", "accepted")], daysOff).schedule;
    expect(accepted.days[0]).toMatchObject({ status: "accepted", dayOff: true });
    expect(accepted.days[0].calls[0].problems).toEqual([
      { message: "Scheduled on a day off", open: false },
    ]);
  });

  it("counts calls outside the cruise dates separately", () => {
    const { schedule } = build([event("a", "2026-12-09", "10:00", "11:00")], [call("1", "a")]);

    expect(schedule.callsOutsideDates).toBe(1);
    expect(schedule.totals.calls).toBe(0);
  });

  it("agrees with Accept day for one person", () => {
    const events = [
      event("a", DAY_1, "10:00", "11:00", { reviewed: false }),
      event("b", DAY_2, "10:00", "11:00"),
    ];
    // Sam's day off on day 2 must not affect Jade.
    const assignments = [call("1", "a"), call("2", "b"), call("3", "b", "sam")];
    const { schedule, issues } = build(events, assignments, { sam: [DAY_2] });

    const plan = (day: string) =>
      planDayAcceptance({ day, crewMemberId: "jade", events, assignments, issues }).kind;

    expect(schedule.days.map((d) => d.hasError)).toEqual([true, false, false]);
    expect([DAY_1, DAY_2, DAY_3].map(plan)).toEqual(["blocked", "ready", "nothing"]);
  });
});