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
  let best: T | null = null;

  for (const cruise of cruises) {
    if (cruise.id === current.id) continue;
    if (cruise.end_date > current.start_date) continue;

    if (
      best === null ||
      cruise.end_date > best.end_date ||
      (cruise.end_date === best.end_date && cruise.start_date > best.start_date)
    ) {
      best = cruise;
    }
  }

  return best;
}