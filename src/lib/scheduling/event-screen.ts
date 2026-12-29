import { callTime } from "./event-crew";
import { compareEvents, type OverviewEvent } from "./schedule-overview";

import { CREW_GROUPS } from "../crew/crew-schema";
import { formatTimes } from "../extraction/event-format";
import { intervalsOverlap, workingInterval, type Interval, type TimedEvent, coveredMinutes } from "./intervals";

/** The dropdown's standard choices: every 15 min up to 1½ h, then every 30. */
export const CALL_OFFSET_STEPS = [0, 15, 30, 45, 60, 75, 90, 120, 150, 180, 210, 240] as const;

/** 30 → "30 min", 60 → "1 h", 90 → "1 h 30 min". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/**
 * The dropdown's choices, smallest first. The call's current offset is
 * always included, even an unusual one (the AI may pick 20), so the select
 * can show it.
 */
export function callOffsetOptions(current?: number): number[] {
  const options = new Set<number>(CALL_OFFSET_STEPS);
  if (current !== undefined) options.add(current);
  return [...options].sort((a, b) => a - b);
}

/**
 * "30 min before (18:00)", "At the start (18:30)",
 * "45 min before (23:45, day before)"; just "30 min before" when the
 * event has no start time.
 */
export function callOffsetLabel(offsetMinutes: number, startTime: string | null): string {
  const offset = offsetMinutes === 0 ? "At the start" : `${formatDuration(offsetMinutes)} before`;
  const call = callTime(startTime, offsetMinutes);
  if (!call) return offset;
  return `${offset} (${call.time}${call.dayBefore ? ", day before" : ""})`;
}

/**
 * The events either side of this one, in calendar order (date, then the
 * calendar's own order within a day). Null at either end or if not found.
 */
export function neighbourEvents<T extends OverviewEvent>(
  events: readonly T[],
  eventId: string,
): { previous: T | null; next: T | null } {
  const sorted = [...events].sort(
    (a, b) => a.event_date.localeCompare(b.event_date) || compareEvents(a, b),
  );
  const index = sorted.findIndex((event) => event.id === eventId);
  if (index === -1) return { previous: null, next: null };

  return {
    previous: sorted[index - 1] ?? null,
    next: sorted[index + 1] ?? null,
  };
}

type ScreenEvent = TimedEvent & { id: string; title: string };

export type CrewClash = { eventId: string; title: string; times: string };

export type AddableCrewMember = {
  crewMemberId: string;
  name: string;
  role: string | null;
  crewGroup: string;
  dayOff: boolean;
  /** Their other calls that would overlap this one (empty when the event has no start). */
  clashes: CrewClash[];
  /** Minutes of calls they already have on this event's date. */
  minutesThatDay: number;
};

/**
 * Who can be added to this event (on board, active, not on it yet), with
 * the same checks the validator would make: a day off, and clashes for the
 * call they would get (callOffsetMinutes). Sorted by group, then name.
 */
export function listAddableCrew(input: {
  event: ScreenEvent;
  callOffsetMinutes: number;
  events: readonly ScreenEvent[];
  assignments: readonly { event_id: string; crew_member_id: string; call_offset_minutes: number }[];
  crew: readonly {
    id: string;
    name: string;
    role: string | null;
    crew_group: string;
    deactivated_at: string | null;
  }[];
  onBoardIds: ReadonlySet<string>;
  daysOff: ReadonlyMap<string, readonly string[]>;
}): AddableCrewMember[] {
  const { event } = input;
  const eventById = new Map(input.events.map((e) => [e.id, e] as const));
  const newCall = workingInterval(event, input.callOffsetMinutes);

  // Everyone's other calls, with when they work.
  const onThisEvent = new Set<string>();
  const callsByMember = new Map<string, { event: ScreenEvent; interval: Interval | null }[]>();

  for (const assignment of input.assignments) {
    if (assignment.event_id === event.id) {
      onThisEvent.add(assignment.crew_member_id);
      continue;
    }
    const other = eventById.get(assignment.event_id);
    if (!other) continue;

    const entry = { event: other, interval: workingInterval(other, assignment.call_offset_minutes) };
    const list = callsByMember.get(assignment.crew_member_id);
    if (list) {
      list.push(entry);
    } else {
      callsByMember.set(assignment.crew_member_id, [entry]);
    }
  }

  const addable: AddableCrewMember[] = [];

  for (const member of input.crew) {
    if (!input.onBoardIds.has(member.id)) continue;
    if (member.deactivated_at !== null) continue;
    if (onThisEvent.has(member.id)) continue;

    const clashes: CrewClash[] = [];
    let minutesThatDay = 0;

    for (const call of callsByMember.get(member.id) ?? []) {
      if (call.interval === null) continue;

      if (call.event.event_date === event.event_date) {
        minutesThatDay += call.interval.end - call.interval.start;
      }
      if (newCall !== null && intervalsOverlap(newCall, call.interval)) {
        clashes.push({
          eventId: call.event.id,
          title: call.event.title,
          times: formatTimes(call.event.start_time, call.event.end_time, call.event.ends_next_day),
        });
      }
    }

    addable.push({
      crewMemberId: member.id,
      name: member.name,
      role: member.role,
      crewGroup: member.crew_group,
      dayOff: input.daysOff.get(member.id)?.includes(event.event_date) ?? false,
      clashes,
      minutesThatDay,
    });
  }

  const groupRank = (group: string) => {
    const index = (CREW_GROUPS as readonly string[]).indexOf(group);
    return index === -1 ? CREW_GROUPS.length : index;
  };

  return addable.sort(
    (a, b) => groupRank(a.crewGroup) - groupRank(b.crewGroup) || a.name.localeCompare(b.name),
  );
}