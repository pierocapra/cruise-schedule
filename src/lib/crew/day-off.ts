import { isRealIsoDate } from "../dates";

export type CruiseDates = { start_date: string; end_date: string };

export type DayOffCheck =
  | { ok: true; day: string }
  | { ok: false; message: string };

/**
 * Checks a day off submitted from the form: a real YYYY-MM-DD date within
 * the cruise's dates, first and last day included. Returns the trimmed date.
 */
export function checkDayOff(day: unknown, cruise: CruiseDates): DayOffCheck {
  if (typeof day !== "string") {
    return { ok: false, message: "Choose a date." };
  }

  const trimmed = day.trim();
  if (trimmed === "") {
    return { ok: false, message: "Choose a date." };
  }

  if (!isRealIsoDate(trimmed)) {
    return { ok: false, message: "Enter a valid date." };
  }

  // Real ISO dates sort correctly as strings.
  if (trimmed < cruise.start_date || trimmed > cruise.end_date) {
    return { ok: false, message: "Days off must fall within the cruise dates." };
  }

  return { ok: true, day: trimmed };
}

export type DayOffRow = { crew_member_id: string; day: string };

/**
 * Groups a cruise's days off by crew member, each list in date order.
 * People with no days off are simply absent from the map.
 */
export function groupDaysOffByMember(rows: DayOffRow[]): Map<string, string[]> {
  const grouped = new Map<string, string[]>();

  for (const row of rows) {
    const days = grouped.get(row.crew_member_id);
    if (days) {
      days.push(row.day);
    } else {
      grouped.set(row.crew_member_id, [row.day]);
    }
  }

  for (const days of grouped.values()) {
    days.sort();
  }

  return grouped;
}