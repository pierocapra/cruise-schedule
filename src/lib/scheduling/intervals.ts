import { isRealIsoDate } from "../dates";

/** Working time assumed for an event with a start time but no end time. */
export const DEFAULT_DURATION_MINUTES = 60;

const MINUTES_PER_DAY = 24 * 60;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// HH:MM from the form or the AI; HH:MM:SS from the database's time column.
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;

/** Minutes since midnight, or null for anything that isn't a valid time. */
export function timeToMinutes(value: string): number | null {
  const match = TIME_PATTERN.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Whole days since 1970-01-01, or null for anything that isn't a real date. */
function dayNumber(isoDate: string): number | null {
  if (!isRealIsoDate(isoDate)) return null;
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  const day = Number(isoDate.slice(8, 10));
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

export type TimedEvent = {
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  ends_next_day: boolean;
};

/** Absolute minutes: start inclusive, end exclusive. */
export type Interval = { start: number; end: number };

/**
 * When one person is working on an event: from their call (start time minus
 * the call offset) to the event's end. No end time means DEFAULT_DURATION_MINUTES
 * after the start. Null when the event has no usable start time or date, so
 * it can't be placed in time at all.
 */
export function workingInterval(event: TimedEvent, callOffsetMinutes: number): Interval | null {
  const day = dayNumber(event.event_date);
  const start = event.start_time === null ? null : timeToMinutes(event.start_time);
  if (day === null || start === null) return null;

  const dayStart = day * MINUTES_PER_DAY;

  let end: number;
  if (event.end_time === null) {
    end = start + DEFAULT_DURATION_MINUTES;
  } else {
    const parsedEnd = timeToMinutes(event.end_time);
    if (parsedEnd === null) return null;
    end = parsedEnd + (event.ends_next_day ? MINUTES_PER_DAY : 0);
  }

  return { start: dayStart + start - callOffsetMinutes, end: dayStart + end };
}

/** True when the intervals share any time. Touching (one ends as the next starts) is fine. */
export function intervalsOverlap(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Total minutes covered by the intervals, counting shared time once:
 * 15:30–17:00 plus 16:00–17:30 is two hours, not three.
 */
export function coveredMinutes(intervals: readonly Interval[]): number {
  const sorted = [...intervals].sort((a, b) => a.start - b.start);

  let total = 0;
  let coveredUntil = -Infinity;
  for (const { start, end } of sorted) {
    if (end <= coveredUntil) continue;
    total += end - Math.max(start, coveredUntil);
    coveredUntil = end;
  }
  return total;
}