import { describe, expect, it } from "vitest";

import {
  MAX_DEPARTMENT_NAME_CHARS,
  MAX_DEPARTMENT_NAMES,
  normalizeDepartmentName,
  prepareDepartmentName,
} from "./department-name-rules";

describe("normalizeDepartmentName", () => {
  it("trims and collapses inner whitespace", () => {
    expect(normalizeDepartmentName("  Production \t  Theatre ")).toBe("Production Theatre");
  });
});

describe("prepareDepartmentName", () => {
  it("accepts a new name and returns it normalised", () => {
    expect(prepareDepartmentName("  Production   Cast ", ["Theatre"])).toEqual({
      ok: true,
      name: "Production Cast",
    });
  });

  it("keeps the capitals as typed", () => {
    expect(prepareDepartmentName("PRODUCTION THEATRE", [])).toEqual({
      ok: true,
      name: "PRODUCTION THEATRE",
    });
  });

  it("rejects blank and missing names", () => {
    for (const value of ["", "   ", undefined, null, 42]) {
      expect(prepareDepartmentName(value, [])).toEqual({
        ok: false,
        message: "Enter a department name.",
      });
    }
  });

  it("rejects names over the limit, after normalising", () => {
    const atLimit = "x".repeat(MAX_DEPARTMENT_NAME_CHARS);
    expect(prepareDepartmentName(`  ${atLimit}  `, []).ok).toBe(true);
    expect(prepareDepartmentName(`${atLimit}x`, [])).toEqual({
      ok: false,
      message: `Department names must be ${MAX_DEPARTMENT_NAME_CHARS} characters or fewer.`,
    });
  });

  it("rejects a duplicate whatever the case or spacing", () => {
    for (const value of ["theatre", " THEATRE ", "Production  theatre"]) {
      expect(prepareDepartmentName(value, ["Theatre", "Production Theatre"])).toEqual({
        ok: false,
        message: "That name is already on your list.",
      });
    }
  });

  it("rejects an eleventh name", () => {
    const full = Array.from({ length: MAX_DEPARTMENT_NAMES }, (_, i) => `Dept ${i}`);
    expect(prepareDepartmentName("One more", full)).toEqual({
      ok: false,
      message: `You can have up to ${MAX_DEPARTMENT_NAMES} department names. Remove one first.`,
    });
  });

  it("reports a duplicate before the cap", () => {
    const full = Array.from({ length: MAX_DEPARTMENT_NAMES }, (_, i) => `Dept ${i}`);
    expect(prepareDepartmentName("dept 3", full)).toEqual({
      ok: false,
      message: "That name is already on your list.",
    });
  });
});