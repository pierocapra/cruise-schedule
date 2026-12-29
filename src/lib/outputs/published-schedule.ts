import { callTime, type CallTime } from "../scheduling/event-crew";
import { workingInterval } from "../scheduling/intervals";
import { listSchedulePeople } from "../scheduling/person-schedule";
import {
  compareEvents,
  type OverviewAssignment,
  type OverviewEvent,
} from "../scheduling/schedule-overview";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** What crew may see about an event. */
export type PublishedEvent = OverviewEvent & {
  venue: string | null;
  notes: string | null;
};

/** One line of the call sheet: who, and when they're called. */
export type SheetCall = {
  crewMemberId: string;
  name: string;
  /** Null when the event has no start time. */
  call: CallTime | null;
};

export type SheetEvent = {
  event: PublishedEvent;
  /** Earliest call first, then by name. */
  crew: SheetCall[];
};

export type PersonDayOutput = {
  crewMemberId: string;
  name: string;
  /** "Cast", "Band" or "Technicians". */
  groupLabel: string;
  dayOff: boolean;
  /** Accepted calls, earliest first, calls without a time last. */
  calls: { event: PublishedEvent; call: CallTime | null }[];
  /** Their calls that day that are still drafts: left out of calls. */
  draftCount: number;
};

export type PublishedDay = {
  date: string;
  /** For the call sheet: events with at least one accepted call. */
  events: SheetEvent[];
  /** Events with no accepted call, so not on the call sheet. */
  eventsLeftOut: PublishedEvent[];
  /** Everyone, including people with nothing that day. */
  people: PersonDayOutput[];
  draftCount: number;
};

type PublishedAssignment = OverviewAssignment & {
  crew_member_id: string;
  call_offset_minutes: number;
};

/**
 * The schedule as crew may see it: accepted calls only, no problems and no
 * statuses. Every output (text, PDF) reads this, so they can't disagree.
 * Pass one day for a daily sheet, or listDays() for the whole cruise.
 */
export function buildPublishedSchedule(input: {
  days: readonly string[];
  events: readonly PublishedEvent[];
  assignments: readonly PublishedAssignment[];
  crew: readonly {
    id: string;
    name: string;
    crew_group: string;
    deactivated_at: string | null;
  }[];
  onBoardIds: ReadonlySet<string>;
  daysOff: ReadonlyMap<string, readonly string[]>;
}): PublishedDay[] {
  // 1. Lookups shared by every day.
  const nameById = new Map(input.crew.map((member) => [member.id, member.name] as const));
  const people = listSchedulePeople(input).flatMap((group) =>
    group.people.map((person) => ({ ...person, groupLabel: group.label })),
  );

  const assignmentsByEvent = new Map<string, PublishedAssignment[]>();
  for (const assignment of input.assignments) {
    const list = assignmentsByEvent.get(assignment.event_id);
    if (list) {
      list.push(assignment);
    } else {
      assignmentsByEvent.set(assignment.event_id, [assignment]);
    }
  }

  return input.days.map((date): PublishedDay => {
    // 2. The day's calls, each with its event.
    const dayEvents = input.events
      .filter((event) => event.event_date === date)
      .sort(compareEvents);
    const dayCalls = dayEvents.flatMap((event) =>
      (assignmentsByEvent.get(event.id) ?? []).map((assignment) => ({ event, assignment })),
    );

    // 3. This one line decides what goes out.
    const accepted = dayCalls.filter(({ assignment }) => assignment.status === "accepted");

    // 4. By event, for the call sheet.
    const sheet = dayEvents.map((event): SheetEvent => ({
      event,
      crew: accepted
        .filter((entry) => entry.event.id === event.id)
        .map(({ assignment }) => ({
          offset: assignment.call_offset_minutes,
          crewMemberId: assignment.crew_member_id,
          name: nameById.get(assignment.crew_member_id) ?? "Unknown person",
          call: callTime(event.start_time, assignment.call_offset_minutes),
        }))
        // Same event, same start: a bigger offset means an earlier call.
        .sort((a, b) => b.offset - a.offset || a.name.localeCompare(b.name))
        .map(({ crewMemberId, name, call }) => ({ crewMemberId, name, call })),
    }));

    // 5. By person, for individual messages.
    const byPerson = people.map((person): PersonDayOutput => {
      const mine = dayCalls.filter(({ assignment }) => assignment.crew_member_id === person.id);

      return {
        crewMemberId: person.id,
        name: person.name,
        groupLabel: person.groupLabel,
        dayOff: input.daysOff.get(person.id)?.includes(date) ?? false,
        calls: accepted
          .filter(({ assignment }) => assignment.crew_member_id === person.id)
          .map(({ event, assignment }) => ({
            startsAt:
              workingInterval(event, assignment.call_offset_minutes)?.start ?? Infinity,
            event,
            call: callTime(event.start_time, assignment.call_offset_minutes),
          }))
          // Infinity - Infinity is NaN, so two untimed calls fall through to the title.
          .sort(
            (a, b) => a.startsAt - b.startsAt || a.event.title.localeCompare(b.event.title),
          )
          .map(({ event, call }) => ({ event, call })),
        draftCount: mine.filter(({ assignment }) => assignment.status === "draft").length,
      };
    });

    return {
      date,
      events: sheet.filter((entry) => entry.crew.length > 0),
      eventsLeftOut: sheet.filter((entry) => entry.crew.length === 0).map((entry) => entry.event),
      people: byPerson,
      draftCount: dayCalls.length - accepted.length,
    };
  });
}

/**
 * Which day Outputs opens on. A valid ?day= wins; otherwise tomorrow,
 * because schedules go out the evening before. Before the cruise that
 * means the first day, and from the last day on, the last day.
 */
export function pickOutputDay(
  days: readonly string[],
  requested: string | string[] | undefined,
  today: string,
): string | null {
  if (days.length === 0) return null;
  if (typeof requested === "string" && days.includes(requested)) return requested;

  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + MS_PER_DAY)
    .toISOString()
    .slice(0, 10);

  // YYYY-MM-DD dates compare correctly as text.
  return days.find((day) => day >= tomorrow) ?? days[days.length - 1];
}