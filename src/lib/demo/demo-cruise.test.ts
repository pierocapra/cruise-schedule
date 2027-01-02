import { describe, expect, it } from "vitest";

import { crewMemberSchema } from "../crew/crew-schema";
import { groupDaysOffByMember } from "../crew/day-off";
import { cruiseSchema } from "../cruises/cruise-schema";
import { addDays } from "../dates";
import { eventSchema } from "../extraction/event-schema";
import { findEventWarnings } from "../extraction/event-warnings";
import { snippetAppearsInSource } from "../extraction/extract-events";
import { cruisePosition, pickNextStep } from "../home/home-summary";
import { prepareGuidelines } from "../scheduling/guidelines";
import { buildScheduleOverview } from "../scheduling/schedule-overview";
import { validateAssignments } from "../scheduling/validate-assignments";
import { DEMO_CHANGES } from "./demo-content";
import { buildDemoCruise, isDemoEvent, toExtractedEvent, type DemoCruise } from "./demo-cruise";

const TODAY = "2027-01-02";

/** Ids a test can rely on: id-1, id-2, ... */
function counter(): () => string {
  let next = 1;
  return () => `id-${next++}`;
}

function build(today = TODAY): DemoCruise {
  return buildDemoCruise({ today, newId: counter() });
}

/** The demo through the app's own validator and overview. */
function inspect(demo: DemoCruise) {
  const eventById = new Map(demo.events.map((event) => [event.id, event]));
  const assignments = demo.assignments.map((assignment, i) => ({ id: `a${i}`, ...assignment }));

  const issues = validateAssignments(
    assignments.map((assignment) => ({
      ...assignment,
      event: eventById.get(assignment.event_id)!,
    })),
    {
      onBoardIds: new Set(demo.cruiseCrew.map((row) => row.crew_member_id)),
      daysOff: groupDaysOffByMember(demo.daysOff),
    },
  );
  const overview = buildScheduleOverview({
    startDate: demo.cruise.start_date,
    endDate: demo.cruise.end_date,
    events: demo.events,
    assignments,
    issues,
  });
  return { issues, overview };
}

describe("buildDemoCruise: dates", () => {
  it("makes today day 3 of 8", () => {
    const { cruise } = build();
    expect(cruise.start_date).toBe("2026-12-31");
    expect(cruise.end_date).toBe("2027-01-07");
    expect(cruisePosition(cruise, TODAY)).toEqual({
      phase: "current",
      dayNumber: 3,
      totalDays: 8,
    });
  });

  it("prints the real weekday and year in the day headings", () => {
    const [schedule] = build().sources;
    expect(schedule.raw_text).toContain("THURSDAY 31 DECEMBER 2026");
    expect(schedule.raw_text).toContain("SATURDAY 2 JANUARY 2027");
    expect(schedule.raw_text.match(/^Time \|/gm)).toHaveLength(8);
  });

  it("marks the deck party as ending the next day, and nothing else", () => {
    const overnight = build().events.filter((event) => event.ends_next_day);
    expect(overnight.map((event) => event.title)).toEqual(["Deck party"]);
  });
});

// A month end, a leap day, a clock change and an ordinary week.
describe.each(["2027-01-02", "2028-02-28", "2027-03-28", "2027-06-16"])(
  "buildDemoCruise on %s",
  (today) => {
    const demo = build(today);
    const { issues, overview } = inspect(demo);

    it("passes the app's own checks for everything a form could save", () => {
      expect(cruiseSchema.safeParse(demo.cruise).error).toBeUndefined();
      for (const member of demo.crew) {
        expect(crewMemberSchema.safeParse(member).error).toBeUndefined();
      }
      for (const event of demo.events) {
        expect(eventSchema.safeParse(event).error).toBeUndefined();
      }
      expect(prepareGuidelines(demo.guidelines)).toEqual({ ok: true, text: demo.guidelines });
    });

    it("has no duplicate events and none outside the cruise", () => {
      const fileNames = new Map(demo.sources.map((source) => [source.id, source.file_name]));
      expect(findEventWarnings(demo.events, demo.cruise, fileNames).size).toBe(0);
    });

    it("has exactly one problem: Chloe working on her day off", () => {
      const chloe = demo.crew.find((member) => member.name === "Chloe Bennett")!;
      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatchObject({
        kind: "day_off",
        crewMemberId: chloe.id,
        days: [addDays(today, 2)],
      });
    });

    it("has accepted days up to tomorrow, then the problem, then drafts", () => {
      expect(overview.days.map((day) => day.status)).toEqual([
        "accepted",
        "accepted",
        "accepted",
        "accepted",
        "problem",
        "draft",
        "draft",
        "draft",
      ]);
      expect(overview.totals.eventsWithoutCrew).toBe(0);
    });

    it("shows every event status except No crew", () => {
      const statuses = overview.days.flatMap((day) => day.events.map((event) => event.status));
      expect(new Set(statuses)).toEqual(new Set(["accepted", "problem", "ready", "draft"]));
    });

    it("makes Home ask for that one problem", () => {
      const next = pickNextStep({
        days: overview.days,
        eventCount: demo.events.length,
        unreviewedCount: demo.events.filter((event) => !event.reviewed).length,
        onBoardCount: demo.cruiseCrew.length,
        today,
      });
      expect(next).toEqual({ kind: "fix_problems", count: 1 });
    });
  },
);

describe("buildDemoCruise: rows that fit together", () => {
  const demo = build();

  it("gives every row its own id", () => {
    const ids = [demo.cruise, ...demo.crew, ...demo.sources, ...demo.events].map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("only points at rows that exist", () => {
    const crewIds = new Set(demo.crew.map((member) => member.id));
    const eventIds = new Set(demo.events.map((event) => event.id));

    for (const row of [...demo.cruiseCrew, ...demo.daysOff, ...demo.sources]) {
      expect(row.cruise_id).toBe(demo.cruise.id);
    }
    for (const row of [...demo.cruiseCrew, ...demo.daysOff, ...demo.assignments]) {
      expect(crewIds.has(row.crew_member_id)).toBe(true);
    }
    for (const assignment of demo.assignments) {
      expect(eventIds.has(assignment.event_id)).toBe(true);
    }
  });

  it("never calls the same person twice for one event", () => {
    const pairs = demo.assignments.map((a) => `${a.event_id}|${a.crew_member_id}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it("gives everyone one day off", () => {
    expect(new Set(demo.daysOff.map((row) => row.crew_member_id)).size).toBe(demo.crew.length);
    expect(demo.daysOff).toHaveLength(demo.crew.length);
  });

  it("gives the same rows for the same inputs", () => {
    expect(build()).toEqual(demo);
  });
});

describe("buildDemoCruise: sources", () => {
  const demo = build();
  const [schedule, changes] = demo.sources;

  it("takes every event from the first source, quoting its text", () => {
    for (const event of demo.events) {
      expect(event.source_file_id).toBe(schedule.id);
      expect(snippetAppearsInSource(event.source_snippet, schedule.raw_text)).toBe(true);
    }
  });

  it("includes other departments in the text but not in the events", () => {
    expect(schedule.raw_text).toContain("Morning trivia");
    expect(demo.events.some((event) => event.title === "Morning trivia")).toBe(false);
  });

  it("leaves the second source to extract, with three valid, new events in it", () => {
    const waiting = DEMO_CHANGES.filter(isDemoEvent).map((line) =>
      toExtractedEvent(line, demo.cruise.start_date),
    );
    expect(waiting).toHaveLength(3);

    for (const event of waiting) {
      expect(eventSchema.safeParse(event).error).toBeUndefined();
      expect(snippetAppearsInSource(event.source_snippet, changes.raw_text)).toBe(true);
      expect(demo.events.some((existing) => existing.title === event.title)).toBe(false);
    }
  });
});