import { describe, expect, it } from "vitest";

import { MAX_EVENT_NOTES_CHARS, prepareEventNotes } from "./event-notes";

describe("prepareEventNotes", () => {
  it("trims the ends and keeps line breaks inside", () => {
    expect(prepareEventNotes("  Spare mic\nJade covers the quick change  ")).toEqual({
      ok: true,
      notes: "Spare mic\nJade covers the quick change",
    });
  });

  it("turns blank notes into null", () => {
    expect(prepareEventNotes("   \n ")).toEqual({ ok: true, notes: null });
  });

  it("refuses notes over the limit", () => {
    const result = prepareEventNotes("a".repeat(MAX_EVENT_NOTES_CHARS + 1));
    expect(result.ok).toBe(false);
  });

  it("refuses anything that isn't text", () => {
    expect(prepareEventNotes(42).ok).toBe(false);
  });
});