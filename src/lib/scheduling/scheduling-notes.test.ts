import { describe, expect, it } from "vitest";

import { MAX_SCHEDULING_NOTES_CHARS, prepareSchedulingNotes } from "./scheduling-notes";

describe("prepareSchedulingNotes", () => {
  it("saves blank or whitespace-only notes as null", () => {
    expect(prepareSchedulingNotes("")).toEqual({ ok: true, notes: null });
    expect(prepareSchedulingNotes("  \n  ")).toEqual({ ok: true, notes: null });
  });

  it("trims the ends but keeps line breaks inside", () => {
    expect(prepareSchedulingNotes("  Line one\nLine two  ")).toEqual({
      ok: true,
      notes: "Line one\nLine two",
    });
  });

  it("accepts notes at the limit", () => {
    const notes = "a".repeat(MAX_SCHEDULING_NOTES_CHARS);
    expect(prepareSchedulingNotes(notes)).toEqual({ ok: true, notes });
  });

  it("rejects notes over the limit", () => {
    const result = prepareSchedulingNotes("a".repeat(MAX_SCHEDULING_NOTES_CHARS + 1));
    expect(result.ok).toBe(false);
  });

  it("rejects anything that isn't text", () => {
    expect(prepareSchedulingNotes(null).ok).toBe(false);
    expect(prepareSchedulingNotes(42).ok).toBe(false);
  });
});