import { describe, expect, it } from "vitest";

import { groupDaysOffByMember } from "../crew/day-off";
import { addDays } from "../dates";
import { eventSchema } from "../extraction/event-schema";
import { snippetAppearsInSource } from "../extraction/extract-events";
import { validateAssignments } from "../scheduling/validate-assignments";
import { buildDemoCruise } from "./demo-cruise";
import { savedDraft, savedExtraction } from "./saved-answers";

const TODAY = "2027-01-02";

function build() {
  let next = 1;
  return buildDemoCruise({ today: TODAY, newId: () => `id-${next++}` });
}

describe("savedExtraction", () => {
  const demo = build();
  const [schedule, changes] = demo.sources;

  it("finds the three late changes, valid and quoting the source", () => {
    const events = savedExtraction(changes)!;
    expect(events.map((event) => [event.event_date, event.title])).toEqual([
      ["2027-01-04", "Meet the singers"],
      ["2027-01-05", "Microphone check - Harbour Lights"],
      ["2027-01-06", "Farewell Show run-through"],
    ]);
    for (const event of events) {
      expect(eventSchema.safeParse(event).error).toBeUndefined();
      expect(snippetAppearsInSource(event.source_snippet, changes.raw_text)).toBe(true);
    }
  });

  it("gives the first schedule's events back exactly as the demo starts", () => {
    const events = savedExtraction(schedule)!;
    expect(events).toHaveLength(demo.events.length);
    events.forEach((event, i) => expect(demo.events[i]).toMatchObject(event));
  });

  it("reads the date as the database returns it", () => {
    const fromDatabase = { ...changes, parsed_at: "2026-12-30T12:00:00+00:00" };
    expect(savedExtraction(fromDatabase)).toEqual(savedExtraction(changes));
  });

  it("has no answer for any other source", () => {
    expect(savedExtraction({ file_name: "My schedule", parsed_at: changes.parsed_at })).toBeNull();
    expect(savedExtraction({ ...changes, parsed_at: null })).toBeNull();
  });
});

describe("savedDraft", () => {
  const demo = build();
  const daysOff = groupDaysOffByMember(demo.daysOff);
  const late = savedExtraction(demo.sources[1])!.map((event, i) => ({
    ...event,
    id: `late-${i}`,
    reviewed: true,
  }));
  const allEvents = [...demo.events, ...late];

  // As the action does: accepted and Ready events are left alone.
  const fixedIds = new Set([
    ...demo.assignments.filter((a) => a.status === "accepted").map((a) => a.event_id),
    ...demo.events.filter((event) => event.crew_ready_at !== null).map((event) => event.id),
  ]);
  const toDraft = allEvents.filter((event) => !fixedIds.has(event.id));
  const draft = savedDraft({ events: toDraft, available: demo.crew, daysOff });

  function crewOf(title: string): string[] {
    const event = toDraft.find((candidate) => candidate.title === title)!;
    const nameById = new Map(demo.crew.map((member) => [member.id, member.name]));
    return draft
      .filter((row) => row.event_id === event.id)
      .map((row) => nameById.get(row.crew_member_id)!);
  }

  it("staffs every event it was asked for, the late changes included", () => {
    const staffed = new Set(draft.map((row) => row.event_id));
    expect(toDraft.length).toBeGreaterThan(late.length);
    expect(toDraft.filter((event) => !staffed.has(event.id))).toEqual([]);
  });

  it("leaves no problems in the whole cruise", () => {
    const eventById = new Map(allEvents.map((event) => [event.id, event]));
    const kept = demo.assignments.filter((a) => fixedIds.has(a.event_id));

    const issues = validateAssignments(
      [...kept, ...draft].map((row, i) => ({
        ...row,
        id: `a${i}`,
        event: eventById.get(row.event_id)!,
      })),
      { onBoardIds: new Set(demo.crew.map((member) => member.id)), daysOff },
    );
    expect(issues).toEqual([]);
  });

  it("replaces Chloe on her day off", () => {
    expect(crewOf("Dance class with the cast")).toEqual(["Luca Ferrante", "Priya Nair"]);
  });

  it("leaves out people who aren't on board or have a new day off", () => {
    const maya = demo.crew.find((member) => member.name === "Maya Collins")!;
    const theo = demo.crew.find((member) => member.name === "Theo Hartley")!;
    const singers = toDraft.filter((event) => event.title === "Meet the singers");

    const rows = savedDraft({
      events: singers,
      available: demo.crew.filter((member) => member.id !== maya.id),
      daysOff: new Map([[theo.id, [addDays(TODAY, 2)]]]),
    });
    expect(rows).toEqual([]);
  });

  it("gives nobody to an event the visitor added", () => {
    const added = { id: "mine", title: "My own event", event_date: TODAY };
    expect(savedDraft({ events: [added], available: demo.crew, daysOff })).toEqual([]);
  });
});