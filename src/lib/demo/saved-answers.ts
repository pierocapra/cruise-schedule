import { addDays } from "../dates";
import type { ExtractedEvent } from "../extraction/event-schema";
import { normalizeTitle } from "../extraction/event-warnings";
import type { DraftAssignment } from "../scheduling/draft-response";
import {
  DEMO_CHANGES,
  DEMO_CHANGES_NAME,
  DEMO_CREW,
  DEMO_SCHEDULE,
  DEMO_SCHEDULE_NAME,
  type DemoCrewKey,
  type DemoLine,
} from "./demo-content";
import { isDemoEvent, toExtractedEvent } from "./demo-cruise";

// What the AI buttons return in the demo: answers written in advance, so a
// visitor never uses live AI. Pure: the actions do the reading and writing.

const LINES_BY_SOURCE = new Map<string, readonly DemoLine[]>([
  [DEMO_SCHEDULE_NAME, DEMO_SCHEDULE],
  [DEMO_CHANGES_NAME, DEMO_CHANGES],
]);

/**
 * The saved Extract answer for one of the demo's two sources, or null for
 * anything else. The dates come from the source's own parsed_at, which
 * buildDemoCruise sets to the day before the cruise. The cruise's dates won't
 * do: the visitor can edit those, and the schedule's text would still say
 * the old ones.
 */
export function savedExtraction(source: {
  file_name: string;
  parsed_at: string | null;
}): ExtractedEvent[] | null {
  const lines = LINES_BY_SOURCE.get(source.file_name);
  if (!lines || !source.parsed_at) return null;

  const cruiseStart = addDays(source.parsed_at.slice(0, 10), 1);
  return lines.filter(isDemoEvent).map((line) => toExtractedEvent(line, cruiseStart));
}

type SavedCall = { crew: DemoCrewKey[]; call: number };

// Where the saved draft differs from the crew the demo starts with: the late
// changes (they start with nobody), and the dance class, where the draft
// respects Chloe's day off.
const DRAFT_CHANGES: Record<string, SavedCall> = {
  "Dance class with the cast": { crew: ["luca", "priya"], call: 15 },
  "Meet the singers": { crew: ["maya", "theo"], call: 0 },
  "Microphone check - Harbour Lights": { crew: ["maya", "theo", "marcus"], call: 0 },
  "Farewell Show run-through": {
    crew: ["maya", "theo", "chloe", "mateo", "hannah"],
    call: 0,
  },
};

// By title, so an event the visitor moved to another time is still staffed.
// Later entries win: a title used twice gets the crew of its last day.
const SAVED_CALLS = new Map<string, SavedCall>([
  ...DEMO_SCHEDULE.filter(isDemoEvent).map(
    (line) =>
      [normalizeTitle(line.title), { crew: line.crew ?? [], call: line.call ?? 0 }] as const,
  ),
  ...Object.entries(DRAFT_CHANGES).map(
    ([title, saved]) => [normalizeTitle(title), saved] as const,
  ),
]);

/**
 * The saved Draft answer for the events that need crew. Events it doesn't
 * know (added or renamed by the visitor) get nobody. People who aren't
 * available, or have that day off, are left out.
 */
export function savedDraft(input: {
  events: readonly { id: string; title: string; event_date: string }[];
  /** Active people on board. */
  available: readonly { id: string; name: string }[];
  daysOff: ReadonlyMap<string, readonly string[]>;
}): DraftAssignment[] {
  const idByName = new Map(input.available.map((person) => [person.name, person.id] as const));

  return input.events.flatMap((event) => {
    const saved = SAVED_CALLS.get(normalizeTitle(event.title));
    if (!saved) return [];

    return saved.crew.flatMap((key) => {
      const crewMemberId = idByName.get(DEMO_CREW[key].name);
      if (crewMemberId === undefined) return [];
      if (input.daysOff.get(crewMemberId)?.includes(event.event_date)) return [];

      return [
        {
          event_id: event.id,
          crew_member_id: crewMemberId,
          call_offset_minutes: saved.call,
        },
      ];
    });
  });
}