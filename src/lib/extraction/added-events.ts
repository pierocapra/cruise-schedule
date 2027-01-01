import {
  eventSchema,
  normalizeEvent,
  type ExtractedEvent,
  type RejectedEvent,
} from "./event-schema";
import { eventKey, type EventKeyFields, type WarningCruise } from "./event-warnings";

/**
 * Stands in for the schedule text, which an added event doesn't have. Shown
 * on Review under the event, so the manager sees where it came from.
 */
export const ADDED_SNIPPET = "Added by the AI from your extraction guidelines";

type CollectInput = {
  /** The model's "requests", unchecked. */
  raw: unknown;
  cruise: WarningCruise;
  /** Printed events from this file, and events the cruise already has. */
  known: readonly EventKeyFields[];
  /** Number given to the first added event in `rejected`. */
  firstIndex: number;
};

/** Every request's added events in one list, skipping anything malformed. */
function listAddedEvents(requests: unknown): unknown[] {
  if (!Array.isArray(requests)) return [];

  return requests.flatMap((request: unknown) => {
    if (typeof request !== "object" || request === null) return [];
    if (!("added_events" in request)) return [];
    return Array.isArray(request.added_events) ? request.added_events : [];
  });
}

/**
 * Checks the events the AI added from the guidelines. They can't be compared
 * with the schedule text, so the dates are checked instead: an added event
 * must be within the cruise. Repeats are dropped quietly: a cruise with two
 * weekly files would otherwise get every weekly meeting twice.
 */
export function collectAddedEvents(input: CollectInput): {
  events: ExtractedEvent[];
  rejected: RejectedEvent[];
} {
  const events: ExtractedEvent[] = [];
  const rejected: RejectedEvent[] = [];
  const seen = new Set(input.known.map(eventKey));

  listAddedEvents(input.raw).forEach((raw, position) => {
    const index = input.firstIndex + position;
    const result = eventSchema.safeParse({
      ...(typeof raw === "object" && raw !== null ? raw : {}),
      // Never the model's: these say where an event came from.
      department: null,
      source_snippet: ADDED_SNIPPET,
    });

    if (!result.success) {
      const problems = result.error.issues.map(
        (issue) => `${issue.path.map(String).join(".")}: ${issue.message}`,
      );
      rejected.push({ index, raw, problems });
      return;
    }

    const event = normalizeEvent(result.data);

    if (
      event.event_date < input.cruise.start_date ||
      event.event_date > input.cruise.end_date
    ) {
      rejected.push({ index, raw, problems: ["event_date: outside the cruise dates"] });
      return;
    }

    const key = eventKey(event);
    if (seen.has(key)) return;

    seen.add(key);
    events.push(event);
  });

  return { events, rejected };
}