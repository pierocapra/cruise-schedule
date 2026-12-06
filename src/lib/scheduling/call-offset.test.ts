import { describe, expect, it } from "vitest";

import { isValidCallOffset, suggestCallOffset } from "./call-offset";

describe("isValidCallOffset", () => {
  it("accepts whole minutes from 0 to 240", () => {
    expect(isValidCallOffset(0)).toBe(true);
    expect(isValidCallOffset(45)).toBe(true);
    expect(isValidCallOffset(240)).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isValidCallOffset(-5)).toBe(false);
    expect(isValidCallOffset(241)).toBe(false);
    expect(isValidCallOffset(12.5)).toBe(false);
    expect(isValidCallOffset(Number.NaN)).toBe(false);
    expect(isValidCallOffset("30")).toBe(false);
  });
});

describe("suggestCallOffset", () => {
  it("is 0 when the event has no crew", () => {
    expect(suggestCallOffset([])).toBe(0);
  });

  it("picks the most common offset", () => {
    expect(suggestCallOffset([30, 30, 60, 15, 30])).toBe(30);
  });

  it("picks the earlier call on a tie", () => {
    expect(suggestCallOffset([15, 60, 15, 60])).toBe(60);
  });

  it("uses the only offset there is", () => {
    expect(suggestCallOffset([45])).toBe(45);
  });
});