// src/lib/scheduling/crew-names.test.ts
import { describe, expect, it } from "vitest";
import {
  buildCrewAliases,
  NOT_ON_CRUISE_TOKEN,
  replaceCrewNames,
} from "./crew-names";

describe("buildCrewAliases", () => {
  it("numbers sorted ids from C01", () => {
    const aliases = buildCrewAliases(["id-b", "id-a", "id-c"]);
    expect([...aliases]).toEqual([
      ["id-a", "C01"],
      ["id-b", "C02"],
      ["id-c", "C03"],
    ]);
  });

  it("ignores duplicate ids", () => {
    expect(buildCrewAliases(["id-a", "id-a"]).size).toBe(1);
  });

  it("returns an empty map for an empty roster", () => {
    expect(buildCrewAliases([]).size).toBe(0);
  });

  it("widens the number past 99 people", () => {
    const ids = Array.from({ length: 100 }, (_, i) =>
      `id-${String(i).padStart(3, "0")}`,
    );
    const aliases = buildCrewAliases(ids);
    expect(aliases.get("id-000")).toBe("C001");
    expect(aliases.get("id-099")).toBe("C100");
  });
});

describe("replaceCrewNames", () => {
  const ana = { id: "id-ana", name: "Ana Lopez" };
  const ben = { id: "id-ben", name: "Ben Carter" };
  const aliases = new Map([
    ["id-ana", "C01"],
    ["id-ben", "C02"],
  ]);

  it("replaces full names with aliases", () => {
    expect(
      replaceCrewNames(
        "Ana Lopez and Ben Carter not together.",
        [ana, ben],
        aliases,
      ),
    ).toBe("[C01] and [C02] not together.");
  });

  it("ignores case and extra whitespace in the text", () => {
    expect(replaceCrewNames("ana   LOPEZ leads", [ana], aliases)).toBe(
      "[C01] leads",
    );
  });

  it("matches across a line break", () => {
    expect(replaceCrewNames("Ana\nLopez leads", [ana], aliases)).toBe(
      "[C01] leads",
    );
  });

  it("handles extra spaces in the roster name", () => {
    const messy = { id: "id-ana", name: "  Ana   Lopez " };
    expect(replaceCrewNames("Ana Lopez leads", [messy], aliases)).toBe(
      "[C01] leads",
    );
  });

  it("matches possessives", () => {
    expect(replaceCrewNames("Ana Lopez's day off", [ana], aliases)).toBe(
      "[C01]'s day off",
    );
  });

  it("does not match inside a longer word", () => {
    const text = "Ana Lopezini and XAna Lopez";
    expect(replaceCrewNames(text, [ana], aliases)).toBe(text);
  });

  it("prefers the longest name", () => {
    const anaFull = { id: "id-full", name: "Ana Lopez Garcia" };
    const both = new Map([...aliases, ["id-full", "C03"]]);
    expect(
      replaceCrewNames("Ana Lopez Garcia, Ana Lopez", [ana, anaFull], both),
    ).toBe("[C03], [C01]");
  });

  it("leaves first names alone", () => {
    expect(replaceCrewNames("Ana leads", [ana], aliases)).toBe("Ana leads");
  });

  it("matches accented names, whatever the Unicode form", () => {
    const jose = { id: "id-ana", name: "José Ruiz" };
    const decomposed = "Jose\u0301 Ruiz leads";
    expect(replaceCrewNames(decomposed, [jose], aliases)).toBe("[C01] leads");
    expect(replaceCrewNames("JOSÉ RUIZ leads", [jose], aliases)).toBe(
      "[C01] leads",
    );
  });

  it("treats regex characters in names literally", () => {
    const tj = { id: "id-ana", name: "Tom (TJ) Jones" };
    const mia = { id: "id-ben", name: "Mia D'Angelo" };
    expect(
      replaceCrewNames("Tom (TJ) Jones, Mia D'Angelo", [tj, mia], aliases),
    ).toBe("[C01], [C02]");
    expect(replaceCrewNames("Tom TJ Jones", [tj], aliases)).toBe(
      "Tom TJ Jones",
    );
  });

  it("marks people who are not on this cruise", () => {
    const off = { id: "id-off", name: "Kim Park" };
    expect(replaceCrewNames("Kim Park rests", [off], aliases)).toBe(
      `${NOT_ON_CRUISE_TOKEN} rests`,
    );
  });

  it("prefers the on-board person when a deactivated one shares the name", () => {
    const oldAna = { id: "id-old", name: "Ana Lopez" };
    expect(replaceCrewNames("Ana Lopez", [oldAna, ana], aliases)).toBe(
      "[C01]",
    );
    expect(replaceCrewNames("Ana Lopez", [ana, oldAna], aliases)).toBe(
      "[C01]",
    );
  });

  it("returns the text unchanged with no crew", () => {
    expect(replaceCrewNames("Anything", [], aliases)).toBe("Anything");
  });

  it("skips blank names", () => {
    const blank = { id: "id-x", name: "   " };
    expect(replaceCrewNames("a b", [blank], aliases)).toBe("a b");
  });
});