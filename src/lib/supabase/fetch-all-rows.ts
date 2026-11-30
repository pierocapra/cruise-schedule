// src/lib/supabase/fetch-all-rows.ts

/**
 * Reads every row of a query, one page at a time. Supabase returns at most
 * 1000 rows per request (the project's max rows setting), and a capped read
 * silently loses the rest. The caller's query must have a stable order
 * (e.g. .order("id")) or rows can repeat or go missing between pages.
 */

export const DEFAULT_PAGE_SIZE = 1000;

type PageResult<T> = { data: T[] | null; error: unknown };

export type FetchAllResult<T> =
  | { ok: true; rows: T[] }
  | { ok: false; error: unknown };

export async function fetchAllRows<T>(
  page: (from: number, to: number) => PromiseLike<PageResult<T>>,
  pageSize: number = DEFAULT_PAGE_SIZE,
): Promise<FetchAllResult<T>> {
  const rows: T[] = [];

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) return { ok: false, error };

    const batch = data ?? [];
    // Stop on an empty page, not a short one: if the project's row limit
    // is lower than pageSize, a full page would look short.
    if (batch.length === 0) return { ok: true, rows };
    rows.push(...batch);
  }
}