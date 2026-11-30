// Newest first: a later end wins; equal ends go to the later start.
function compareDesc(a: string, b: string): number {
  return a < b ? 1 : a > b ? -1 : 0;
}

export type CruiseDates = {
  id: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
};

/**
 * The cruise that ended most recently on or before `current` starts.
 * "On or before", not "before": back-to-back cruises usually share the
 * turnaround day (one ends the morning the next begins).
 *
 * Archived cruises count; archived means hidden, not gone. Ties on end date
 * go to the later start (the shorter, more recent cruise). ISO dates compare
 * correctly as plain strings.
 */
export function pickPreviousCruise<T extends CruiseDates>(
  cruises: readonly T[],
  current: CruiseDates,
): T | null {
  return pickPreviousCruises(cruises, current, 1)[0] ?? null;
}


/**
 * Up to `count` cruises that ended on or before `current` starts, newest
 * first. Same rules as pickPreviousCruise (turnaround day counts, archived
 * cruises count, ties on end date go to the later start).
 */
export function pickPreviousCruises<T extends CruiseDates>(
  cruises: readonly T[],
  current: CruiseDates,
  count: number,
): T[] {
  if (!Number.isInteger(count) || count < 1) return [];

  return cruises
    .filter(
      (cruise) =>
        cruise.id !== current.id && cruise.end_date <= current.start_date,
    )
    .sort(
      (a, b) =>
        compareDesc(a.end_date, b.end_date) ||
        compareDesc(a.start_date, b.start_date),
    )
    .slice(0, count);
}