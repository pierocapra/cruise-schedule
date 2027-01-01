import { describe, expect, it } from "vitest";

import { ADDED_SNIPPET, collectAddedEvents } from "./added-events";
import { extractEvents } from "./extract-events";
import {
  MAX_EXTRACTION_GUIDANCE_CHARS,
  prepareExtractionGuidance,
  splitRequests,
  type ExtractionGuidance,
} from "./extraction-guidance";
import type { ModelClient, ModelRequest } from "./model-client";
import { buildExtractionPrompt } from "./prompt";

const ROW = "20:00 - 21:00 | Theatre | Starlight | Production Theatre";
const RAW = `SATURDAY 14 NOV 2026\n${ROW}`;
const DEPARTMENTS = ["Production Theatre"];

// Friday 13 to Thursday 19 November 2026.
const GUIDANCE: ExtractionGuidance = {
  guidelines: 'Every Thursday at 4pm add "Entertainment team meeting".',
  cruiseNotes: 'For each Production show add "Dress duties" at 10am.',
  cruise: { start_date: "2026-11-13", end_date: "2026-11-19" },
};
const NO_GUIDANCE: ExtractionGuidance = { ...GUIDANCE, guidelines: " ", cruiseNotes: "" };

const SHOW = {
  event_date: "2026-11-14",
  start_time: "20:00",
  end_time: "21:00",
  ends_next_day: false,
  venue: "Theatre",
  type: "show",
  title: "Starlight",
  department: "Production Theatre",
  notes: null,
  source_snippet: ROW,
};

function added(overrides: Record<string, unknown> = {}) {
  return {
    event_date: "2026-11-14",
    start_time: "10:00",
    end_time: null,
    ends_next_day: false,
    venue: null,
    type: "other",
    title: "Dress duties",
    notes: null,
    ...overrides,
  };
}

async function run(
  addedEvents: unknown,
  overrides: Partial<Parameters<typeof extractEvents>[0]> = {},
) {
  const calls: ModelRequest[] = [];
  const client: ModelClient = {
    async generateJson(request) {
      calls.push(request);
      return JSON.stringify({
        events: [SHOW],
        requests: [{ request: 1, added_events: addedEvents }],
      });
    },
  };
  const result = await extractEvents({
    rawText: RAW,
    departmentNames: DEPARTMENTS,
    client,
    guidance: GUIDANCE,
    ...overrides,
  });
  if (!result.ok) throw new Error(result.message);
  return { ...result, titles: result.events.map((e) => e.title), call: calls[0] };
}

describe("prepareExtractionGuidance", () => {
  it("trims, and accepts blank text and text at the limit", () => {
    expect(prepareExtractionGuidance("  hi  ")).toEqual({ ok: true, text: "hi" });
    expect(prepareExtractionGuidance("  ")).toEqual({ ok: true, text: "" });
    expect(prepareExtractionGuidance("a".repeat(MAX_EXTRACTION_GUIDANCE_CHARS)).ok).toBe(true);
  });

  it("rejects text over the limit and anything that isn't text", () => {
    expect(prepareExtractionGuidance("a".repeat(MAX_EXTRACTION_GUIDANCE_CHARS + 1)).ok).toBe(false);
    expect(prepareExtractionGuidance(null).ok).toBe(false);
  });
});

describe("splitRequests", () => {
  it("makes one request per line, without blank lines, bullets or numbers", () => {
    expect(splitRequests("First\n\n- Second\r\n  • Third\n4. Fourth\n5) Fifth\n")).toEqual([
      "First",
      "Second",
      "Third",
      "Fourth",
      "Fifth",
    ]);
  });

  it("keeps a line that starts with a time or a date", () => {
    expect(splitRequests("10am every day: warm-up\n24 December: nothing")).toEqual([
      "10am every day: warm-up",
      "24 December: nothing",
    ]);
  });

  it("gives an empty list for blank text", () => {
    expect(splitRequests(" \n ")).toEqual([]);
  });
});

describe("the prompt", () => {
  const plain = buildExtractionPrompt({ rawText: RAW, departmentNames: DEPARTMENTS });

  it("is unchanged when both boxes are blank", () => {
    expect(
      buildExtractionPrompt({
        rawText: RAW,
        departmentNames: DEPARTMENTS,
        guidance: NO_GUIDANCE,
      }),
    ).toEqual(plain);
  });

  it("gives both texts and every date with its weekday", () => {
    const { system, user } = buildExtractionPrompt({
      rawText: RAW,
      departmentNames: DEPARTMENTS,
      guidance: GUIDANCE,
    });

    expect(system.startsWith(plain.system)).toBe(true);
    expect(system).toContain("added_events");
    expect(user).toContain(GUIDANCE.guidelines);
    expect(user).toContain(GUIDANCE.cruiseNotes);
    expect(user).toContain("2026-11-13 Friday");
    expect(user).toContain("2026-11-19 Thursday");
    expect(user).not.toContain("2026-11-20");
  });

  it("numbers the requests through both boxes", () => {
    const { user } = buildExtractionPrompt({
      rawText: RAW,
      departmentNames: DEPARTMENTS,
      guidance: { ...GUIDANCE, guidelines: "One\n\nTwo", cruiseNotes: "- Three" },
    });

    expect(user).toContain("Number of requests: 3");
    expect(user).toContain("For every cruise:\n1. One\n2. Two\n\nFor this cruise:\n3. Three\n");
  });
});

describe("added events", () => {
  it("keeps them without schedule text, marked with where they came from", async () => {
    const result = await run([added()]);

    expect(result.titles).toEqual(["Starlight", "Dress duties"]);
    expect(result.events[1]).toMatchObject({
      source_snippet: ADDED_SNIPPET,
      department: null,
    });
    expect(JSON.stringify(result.call.jsonSchema)).toContain("added_events");
  });

  it("ignores a department or snippet the model made up", async () => {
    const result = await run([added({ department: "Spa", source_snippet: ROW })]);
    expect(result.events[1]).toMatchObject({
      source_snippet: ADDED_SNIPPET,
      department: null,
    });
  });

  it("rejects dates outside the cruise and invalid events", async () => {
    const result = await run([
      added({ event_date: "2026-11-20" }),
      added({ start_time: "10am" }),
      "nonsense",
      added(),
    ]);
    expect(result.titles).toEqual(["Starlight", "Dress duties"]);
    expect(result.rejected.map((r) => r.index)).toEqual([1, 2, 3]);
  });

  it("drops repeats: two shows on one day, or an event already printed", async () => {
    const result = await run([
      added(),
      added({ title: "Dress Duties" }),
      added({ title: "Starlight", start_time: "20:00" }),
    ]);
    expect(result.titles).toEqual(["Starlight", "Dress duties"]);
    expect(result.rejected).toEqual([]);
  });

  it("doesn't add what the cruise already has from another file", async () => {
    const result = await run([added()], {
      existingEvents: [
        { event_date: "2026-11-14", start_time: "10:00:00", title: "Dress duties" },
      ],
    });
    expect(result.titles).toEqual(["Starlight"]);
  });

  it("ignores added events when there is no guidance", async () => {
    expect((await run([added()], { guidance: NO_GUIDANCE })).titles).toEqual(["Starlight"]);
    expect((await run([added()], { guidance: undefined })).titles).toEqual(["Starlight"]);
  });

  it("collects the events of every request, skipping malformed ones", () => {
    const { events } = collectAddedEvents({
      raw: [
        { request: 1, added_events: [added()] },
        "nonsense",
        { request: 2 },
        { request: 3, added_events: [added({ title: "Team meeting" })] },
      ],
      cruise: GUIDANCE.cruise,
      known: [],
      firstIndex: 0,
    });
    expect(events.map((event) => event.title)).toEqual(["Dress duties", "Team meeting"]);
  });

  it("copes with a missing list", async () => {
    expect((await run(undefined)).titles).toEqual(["Starlight"]);
    expect(
      collectAddedEvents({ raw: undefined, cruise: GUIDANCE.cruise, known: [], firstIndex: 0 }),
    ).toEqual({ events: [], rejected: [] });
  });
});