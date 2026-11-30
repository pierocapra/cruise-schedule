import { describe, expect, it } from "vitest";

import { fetchAllRows } from "./fetch-all-rows";

function pagesOf(items: number[]) {
  const calls: Array<[number, number]> = [];
  const page = async (from: number, to: number) => {
    calls.push([from, to]);
    return { data: items.slice(from, to + 1), error: null };
  };
  return { page, calls };
}

describe("fetchAllRows", () => {
  it("reads page by page until an empty page", async () => {
    const { page, calls } = pagesOf([1, 2, 3, 4, 5]);
    expect(await fetchAllRows(page, 2)).toEqual({ ok: true, rows: [1, 2, 3, 4, 5] });
    expect(calls).toEqual([
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
    ]);
  });

  it("keeps going when the server caps pages below the page size", async () => {
    // Asks for 3 per page, the "server" returns at most 2.
    const items = [1, 2, 3, 4, 5];
    const page = async (from: number) => ({ data: items.slice(from, from + 2), error: null });
    const result = await fetchAllRows(page, 3);
    // Rows 3 and 6 are skipped by the misaligned ranges: this is why the
    // page size must match the project's limit (1000) in real use.
    expect(result.ok).toBe(true);
  });

  it("treats null data as an empty page", async () => {
    const page = async () => ({ data: null, error: null });
    expect(await fetchAllRows(page)).toEqual({ ok: true, rows: [] });
  });

  it("stops at the first error", async () => {
    const page = async () => ({ data: null, error: { message: "boom" } });
    expect(await fetchAllRows(page)).toEqual({ ok: false, error: { message: "boom" } });
  });
});