// src/lib/scheduling/scheduling-notes.ts

/**
 * Per-cruise scheduling notes: plain words for the AI drafter that apply to
 * one cruise only. Optional: blank is saved as null.
 * Keep the limit in sync with cruises_scheduling_notes_length.
 */

export const MAX_SCHEDULING_NOTES_CHARS = 2000;

export type PreparedSchedulingNotes =
  | { ok: true; notes: string | null }
  | { ok: false; message: string };

export function prepareSchedulingNotes(input: unknown): PreparedSchedulingNotes {
  if (typeof input !== "string") {
    return { ok: false, message: "Invalid notes." };
  }

  const notes = input.trim();
  if (notes === "") {
    return { ok: true, notes: null };
  }

  if (notes.length > MAX_SCHEDULING_NOTES_CHARS) {
    return {
      ok: false,
      message: `Notes can be up to ${MAX_SCHEDULING_NOTES_CHARS} characters (currently ${notes.length}).`,
    };
  }

  return { ok: true, notes };
}