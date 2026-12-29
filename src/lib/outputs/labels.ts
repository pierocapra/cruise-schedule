import { formatTimes } from "../extraction/event-format";
import type { CallTime } from "../scheduling/event-crew";
import type { PublishedEvent, SheetCall } from "./published-schedule";

/** "09:45", "23:45 (day before)", or "Time to be confirmed". */
export function callLabel(call: CallTime | null): string {
  if (call === null) return "Time to be confirmed";
  return call.dayBefore ? `${call.time} (day before)` : call.time;
}

/** "10:00–11:00", or null when the event has no times. */
export function eventTimes(event: PublishedEvent): string | null {
  if (event.start_time === null && event.end_time === null) return null;
  return formatTimes(event.start_time, event.end_time, event.ends_next_day);
}

export type EmptyDayLabel = "To be confirmed" | "Day off" | "No calls";

/**
 * What to say when there is nothing to list. Never "No calls" while there
 * are drafts: the person may well be working, it just isn't final yet.
 */
export function emptyDayLabel(day: { dayOff?: boolean; draftCount: number }): EmptyDayLabel {
  if (day.draftCount > 0) return "To be confirmed";
  return day.dayOff ? "Day off" : "No calls";
}

/** People with the same call time together, keeping the crew's order. */
export function groupByCall(crew: readonly SheetCall[]): { label: string; names: string[] }[] {
  const namesByCall = new Map<string, string[]>();
  for (const member of crew) {
    const label = callLabel(member.call);
    const names = namesByCall.get(label);
    if (names) {
      names.push(member.name);
    } else {
      namesByCall.set(label, [member.name]);
    }
  }
  return [...namesByCall].map(([label, names]) => ({ label, names }));
}