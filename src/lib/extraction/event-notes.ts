// Keep in sync with the extracted_events notes length check (1000).
export const MAX_EVENT_NOTES_CHARS = 1000;

export type PreparedEventNotes =
  | { ok: true; notes: string | null }
  | { ok: false; message: string };

/** Trims the ends (line breaks inside stay); blank clears the notes. */
export function prepareEventNotes(text: unknown): PreparedEventNotes {
  if (typeof text !== "string") {
    return { ok: false, message: "Invalid notes." };
  }
  const trimmed = text.trim();
  if (trimmed.length > MAX_EVENT_NOTES_CHARS) {
    return {
      ok: false,
      message: `Notes must be ${MAX_EVENT_NOTES_CHARS} characters or fewer.`,
    };
  }
  return { ok: true, notes: trimmed === "" ? null : trimmed };
}