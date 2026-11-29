import { describe, expect, it } from "vitest";

import { MAX_GUIDELINES_CHARS, prepareGuidelines } from "./guidelines";

describe("prepareGuidelines", () => {
  it("trims the text", () => {
    expect(prepareGuidelines("  Two dancers per show.\n")).toEqual({
      ok: true,
      text: "Two dancers per show.",
    });
  });

  it("allows empty guidelines", () => {
    expect(prepareGuidelines("   ")).toEqual({ ok: true, text: "" });
  });

  it("accepts exactly the limit, measured after trimming", () => {
    const atLimit = "x".repeat(MAX_GUIDELINES_CHARS);
    expect(prepareGuidelines(`  ${atLimit}  `)).toEqual({ ok: true, text: atLimit });
  });

  it("rejects text over the limit", () => {
    expect(prepareGuidelines("x".repeat(MAX_GUIDELINES_CHARS + 1))).toEqual({
      ok: false,
      message: `Guidelines must be ${MAX_GUIDELINES_CHARS} characters or fewer.`,
    });
  });

  it("rejects anything that isn't text", () => {
    for (const value of [undefined, null, 42, {}]) {
      expect(prepareGuidelines(value)).toEqual({ ok: false, message: "Invalid guidelines." });
    }
  });
});