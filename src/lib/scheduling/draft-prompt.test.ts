import { describe, expect, it } from "vitest";

import {
  DRAFT_SYSTEM_PROMPT,
  type DraftEvent,
  type DraftPromptInput,
  buildDraftPrompt,
} from "./draft-prompt";

// m1 -> C01, m2 -> C02. m3 is on the roster but not on board.
const roster = [
  { id: "m1", name: "Ana Lopez" },
  { id: "m2", name: "Ben Hart" },
  { id: "m3", name: "Old Timer" },
];

function event(overrides: Partial<DraftEvent> & { id: string }): DraftEvent {
  return {
    event_date: "2026-12-10",
    start_time: null,
    end_time: null,
    ends_next_day: false,
    venue: null,
    type: "show",
    title: "Untitled",
    notes: null,
    ...overrides,
  };
}

// Sorted: e1 (10th 21:00) E001, e3 (10th, no start) E002,
// e2 (11th 19:00) E003, e4 (11th 22:00) E004.
const events: DraftEvent[] = [
  event({ id: "e2", event_date: "2026-12-11", start_time: "19:00:00", end_time: "20:30:00", title: "Starlight", venue: "Theatre" }),
  event({ id: "e1", start_time: "21:00:00", type: "rehearsal", title: "Rehearsal with Ben Hart" }),
  event({ id: "e3", type: "other", title: "Dressing room\nduty" }),
  event({ id: "e4", event_date: "2026-12-11", start_time: "22:00:00", end_time: "01:00:00", ends_next_day: true, title: "Late show" }),
];

function baseInput(overrides: Partial<DraftPromptInput> = {}): DraftPromptInput {
  return {
    cruise: { start_date: "2026-12-10", end_date: "2026-12-17" },
    guidelines: "",
    cruiseNotes: null,
    events,
    roster,
    onBoard: [
      { id: "m2", role: "Guitar", crew_group: "Band", daysOff: [] },
      { id: "m1", role: "Dancer", crew_group: "Cast", daysOff: ["2026-12-15", "2026-12-12"] },
    ],
    accepted: [{ event_id: "e4", crew_member_id: "m1", call_offset_minutes: 30 }],
    history: { rows: [], previousCruiseIds: [] },
    ...overrides,
  };
}

/** The text under one "## heading", up to the next heading. */
function sectionText(user: string, heading: string): string {
  const marker = `## ${heading}\n`;
  const start = user.indexOf(marker);
  if (start === -1) throw new Error(`missing section: ${heading}`);
  const rest = user.slice(start + marker.length);
  const end = rest.indexOf("\n\n## ");
  return end === -1 ? rest : rest.slice(0, end);
}

describe("buildDraftPrompt", () => {
  it("numbers events by date and time, no start time last", () => {
    const { eventAliases } = buildDraftPrompt(baseInput());
    expect([...eventAliases]).toEqual([
      ["e1", "E001"],
      ["e3", "E002"],
      ["e2", "E003"],
      ["e4", "E004"],
    ]);
  });

  it("drafts only events with no accepted assignments", () => {
    const { draftEventIds, user } = buildDraftPrompt(baseInput());
    expect(draftEventIds).toEqual(["e1", "e3", "e2"]);
    expect(sectionText(user, "Events to staff")).not.toContain("E004");
  });

  it("writes the events to staff, with names replaced", () => {
    const { user } = buildDraftPrompt(baseInput());
    expect(sectionText(user, "Events to staff")).toBe(
      [
        "E001 | 2026-12-10 | 21:00 (no end time) | rehearsal | Rehearsal with [C02]",
        "E002 | 2026-12-10 | no start time | other | Dressing room duty",
        "E003 | 2026-12-11 | 19:00-20:30 | show | Starlight | venue: Theatre",
      ].join("\n"),
    );
  });

  it("writes fixed assignments with their call offsets", () => {
    const { user } = buildDraftPrompt(baseInput());
    expect(sectionText(user, "Already staffed (fixed, do not change)")).toBe(
      "E004 | 2026-12-11 | 22:00-01:00 (ends next day) | show | Late show | crew: C01 (call 30 min before)",
    );
  });

  it("lists crew on board by alias, with sorted days off", () => {
    const { user } = buildDraftPrompt(baseInput());
    expect(sectionText(user, "Crew on board")).toBe(
      [
        "C01 | Cast | Dancer | days off: 2026-12-12, 2026-12-15",
        "C02 | Band | Guitar | days off: none",
      ].join("\n"),
    );
  });

  it("replaces names in the guidelines and the cruise notes", () => {
    const { user } = buildDraftPrompt(
      baseInput({
        guidelines: "Ana Lopez leads the warm-up.",
        cruiseNotes: "Old Timer is covering on deck.",
      }),
    );
    expect(sectionText(user, "Manager's guidelines")).toBe("[C01] leads the warm-up.");
    expect(sectionText(user, "Notes for this cruise")).toBe(
      "[not on this cruise] is covering on deck.",
    );
  });

  it("shows (none) for empty sections", () => {
    const { user } = buildDraftPrompt(baseInput());
    expect(sectionText(user, "Manager's guidelines")).toBe("(none)");
    expect(sectionText(user, "Notes for this cruise")).toBe("(none)");
    expect(sectionText(user, "Rotation history (previous cruises)")).toBe("(none)");
  });

  it("includes rotation history lines", () => {
    const { user } = buildDraftPrompt(
      baseInput({
        history: {
          rows: [{ cruise_id: "c1", crew_member_id: "m2", title: "Deck party", times: 2 }],
          previousCruiseIds: ["c1"],
        },
      }),
    );
    expect(sectionText(user, "Rotation history (previous cruises)")).toBe(
      "C02 - last cruise: Deck party x2",
    );
  });

  it("uses the static system prompt", () => {
    expect(buildDraftPrompt(baseInput()).system).toBe(DRAFT_SYSTEM_PROMPT);
  });
});