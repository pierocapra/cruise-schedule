/** Same range as the assignments table's check. */
export const MAX_CALL_OFFSET_MINUTES = 240;

/** A whole number of minutes before the start, 0 to 240. */
export function isValidCallOffset(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_CALL_OFFSET_MINUTES
  );
}

/**
 * The offset to give someone newly added to an event: the one most of the
 * event's crew already have. On a tie, the earlier call (larger offset):
 * too early is safer than too late. No crew yet: 0 (called at the start).
 */
export function suggestCallOffset(existing: readonly number[]): number {
  const counts = new Map<number, number>();
  for (const offset of existing) {
    counts.set(offset, (counts.get(offset) ?? 0) + 1);
  }

  let best = 0;
  let bestCount = 0;
  for (const [offset, count] of counts) {
    if (count > bestCount || (count === bestCount && offset > best)) {
      best = offset;
      bestCount = count;
    }
  }
  return best;
}