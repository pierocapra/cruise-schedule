import { z } from "zod";

import { eventFieldsSchema } from "./event-schema";

/**
 * JSON Schema for the model's response: {"events": [ ...event fields... ]}.
 * Built from the plain field schema only. The cross-field rules (dates that
 * exist, end after start, ...) are enforced afterwards by eventSchema.
 */
export const EVENTS_JSON_SCHEMA = z.toJSONSchema(
  z.object({ events: z.array(eventFieldsSchema) }),
);

/**
 * Used when there are guidelines: also allows events that aren't printed in
 * the schedule. They have no department label and no schedule text to copy.
 * Grouped by request, so the model has to answer each one.
 */
export const EVENTS_WITH_ADDED_JSON_SCHEMA = z.toJSONSchema(
  z.object({
    events: z.array(eventFieldsSchema),
    requests: z.array(
      z.object({
        request: z.number().int(),
        added_events: z.array(
          eventFieldsSchema.omit({ department: true, source_snippet: true }),
        ),
      }),
    ),
  }),
);