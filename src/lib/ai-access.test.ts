import { describe, expect, it } from "vitest";

import { isAiAllowed } from "./ai-access";

describe("isAiAllowed", () => {
  const list = "piero@example.com, Maya@Example.com";

  it("allows a listed email, whatever the spaces and capitals", () => {
    expect(isAiAllowed("piero@example.com", list)).toBe(true);
    expect(isAiAllowed("maya@example.com", list)).toBe(true);
  });

  it("refuses an email that isn't listed, or only looks similar", () => {
    expect(isAiAllowed("someone@example.com", list)).toBe(false);
    expect(isAiAllowed("o@example.com", list)).toBe(false);
  });

  it("refuses everyone when the list is empty", () => {
    expect(isAiAllowed("piero@example.com", "")).toBe(false);
    expect(isAiAllowed("piero@example.com", " , ")).toBe(false);
  });

  it("refuses an account without an email, such as a demo visitor", () => {
    expect(isAiAllowed(undefined, list)).toBe(false);
    expect(isAiAllowed("", "")).toBe(false);
  });
});