// src/lib/scheduling/draft-response.ts

/**
 * The AI draft's answer: {"events": [{"event": "E001", "crew": ["C01"],
 * "call_offset_minutes": 30}]}. The JSON Schema sent to the model holds the
 * plain fields only; mapDraftResponse checks everything else, maps aliases
 * back to ids and drops (and counts) rows it can't trust. Rule problems such
 * as overlaps or days off are kept: the validator flags them on the drafts.
 */

import { z } from "zod";

import { invertAliases } from "./aliases";

// Keep in sync with assignments_call_offset_range.
export const MIN_CALL_OFFSET_MINUTES = 0;
export const MAX_CALL_OFFSET_MINUTES = 240;

const draftRowFieldsSchema = z.object({
  event: z.string(),
  crew: z.array(z.string()),
  call_offset_minutes: z.number().int(),
});

export const DRAFT_JSON_SCHEMA = z.toJSONSchema(
  z.object({ events: z.array(draftRowFieldsSchema) }),
);

// Only the outer shape: rows are checked one by one, so one bad row can't
// throw away the rest of the answer.
const responseShapeSchema = z.object({ events: z.array(z.unknown()) });

export type DraftAssignment = {
  event_id: string;
  crew_member_id: string;
  call_offset_minutes: number;
};

export type DraftMappingResult =
  | {
      ok: true;
      assignments: DraftAssignment[];
      /** Person-on-event suggestions that were dropped. */
      skipped: number;
      /** Events asked for that ended up with nobody. */
      unstaffedEvents: number;
    }
  | { ok: false; message: string };

export type DraftMappingInput = {
  responseText: string;
  eventAliases: ReadonlyMap<string, string>; // event id -> E001
  crewAliases: ReadonlyMap<string, string>; // crew id -> C01
  draftEventIds: readonly string[];
};

const UNREADABLE: DraftMappingResult = {
  ok: false,
  message: "The AI's answer could not be read. Please try again.",
};

/** "[c01]" or " e001 " -> "C01" / "E001". */
function normalizeAlias(value: string): string {
  return value.trim().replace(/^\[(.*)\]$/, "$1").trim().toUpperCase();
}

// How many suggestions a row that fails its schema stood for.
function suggestionsIn(raw: unknown): number {
  if (raw && typeof raw === "object") {
    const crew = (raw as { crew?: unknown }).crew;
    if (Array.isArray(crew)) return crew.length;
  }
  return 1;
}

function offsetInRange(minutes: number): boolean {
  return minutes >= MIN_CALL_OFFSET_MINUTES && minutes <= MAX_CALL_OFFSET_MINUTES;
}

export function mapDraftResponse(input: DraftMappingInput): DraftMappingResult {
  let json: unknown;
  try {
    json = JSON.parse(input.responseText);
  } catch {
    return UNREADABLE;
  }

  const shape = responseShapeSchema.safeParse(json);
  if (!shape.success) return UNREADABLE;

  const eventIdByAlias = invertAliases(input.eventAliases);
  const crewIdByAlias = invertAliases(input.crewAliases);
  const askedFor = new Set(input.draftEventIds);
  const seenEvents = new Set<string>();

  const assignments: DraftAssignment[] = [];
  let skipped = 0;

  for (const raw of shape.data.events) {
    const row = draftRowFieldsSchema.safeParse(raw);
    if (!row.success) {
      skipped += suggestionsIn(raw);
      continue;
    }

    const { event, crew, call_offset_minutes } = row.data;
    const eventId = eventIdByAlias.get(normalizeAlias(event));

    // Whole row dropped: invented event, a fixed (or other) event it wasn't
    // asked to staff, an event already answered, or an impossible call time.
    if (
      eventId === undefined ||
      !askedFor.has(eventId) ||
      seenEvents.has(eventId) ||
      !offsetInRange(call_offset_minutes)
    ) {
      skipped += crew.length;
      continue;
    }
    seenEvents.add(eventId);

    const people = new Set<string>();
    for (const alias of crew) {
      const crewId = crewIdByAlias.get(normalizeAlias(alias));
      // Invented person, someone not on board, or listed twice on this event.
      if (crewId === undefined || people.has(crewId)) {
        skipped++;
        continue;
      }
      people.add(crewId);
      assignments.push({
        event_id: eventId,
        crew_member_id: crewId,
        call_offset_minutes,
      });
    }
  }

  const staffed = new Set(assignments.map((a) => a.event_id));
  const unstaffedEvents = input.draftEventIds.filter((id) => !staffed.has(id)).length;

  return { ok: true, assignments, skipped, unstaffedEvents };
}