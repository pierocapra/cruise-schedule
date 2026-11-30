import { describe, expect, it } from "vitest";

import { buildAliases, invertAliases } from "./aliases";

describe("buildAliases", () => {
  it("numbers ids in the order given, with the prefix", () => {
    const aliases = buildAliases(["b", "a", "c"], "C");
    expect([...aliases]).toEqual([
      ["b", "C01"],
      ["a", "C02"],
      ["c", "C03"],
    ]);
  });

  it("pads to the minimum width", () => {
    const aliases = buildAliases(["x", "y"], "E", 3);
    expect(aliases.get("x")).toBe("E001");
    expect(aliases.get("y")).toBe("E002");
  });

  it("widens when the count needs more digits", () => {
    const ids = Array.from({ length: 100 }, (_, i) => `id-${i}`);
    const aliases = buildAliases(ids, "C");
    expect(aliases.get("id-0")).toBe("C001");
    expect(aliases.get("id-99")).toBe("C100");
  });

  it("keeps the first position of a duplicate id", () => {
    const aliases = buildAliases(["a", "b", "a", "c"], "C");
    expect([...aliases]).toEqual([
      ["a", "C01"],
      ["b", "C02"],
      ["c", "C03"],
    ]);
  });

  it("returns an empty map for no ids", () => {
    expect(buildAliases([], "E", 3).size).toBe(0);
  });
});

describe("invertAliases", () => {
  it("maps each alias back to its id", () => {
    const aliases = buildAliases(["u1", "u2"], "E", 3);
    const back = invertAliases(aliases);
    expect(back.get("E001")).toBe("u1");
    expect(back.get("E002")).toBe("u2");
    expect(back.get("E003")).toBeUndefined();
  });
});