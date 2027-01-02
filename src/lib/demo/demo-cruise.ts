import type { CrewMemberInput } from "../crew/crew-schema";
import type { CruiseInput } from "../cruises/cruise-schema";
import { addDays } from "../dates";
import type { ExtractedEvent } from "../extraction/event-schema";
import type { AssignmentStatus } from "../scheduling/schedule-overview";
import {
  DEMO_CHANGES,
  DEMO_CHANGES_NAME,
  DEMO_CREW,
  DEMO_DEPARTMENT_NAMES,
  DEMO_GUIDELINES,
  DEMO_LAST_ACCEPTED_DAY,
  DEMO_SCHEDULE,
  DEMO_SCHEDULE_NAME,
  DEMO_SHIP,
  DEMO_TODAY_DAY,
  DEMO_TOTAL_DAYS,
  type DemoCrewKey,
  type DemoLine,
} from "./demo-content";

/**
 * The demo as database rows. Fields are named after the columns, so each list
 * can be inserted as it is; user_id is left to the column's default.
 */
export type DemoCruise = {
  departmentNames: { name: string }[];
  guidelines: string;
  cruise: CruiseInput & { id: string };
  crew: (CrewMemberInput & { id: string })[];
  cruiseCrew: { cruise_id: string; crew_member_id: string }[];
  daysOff: { cruise_id: string; crew_member_id: string; day: string }[];
  sources: {
    id: string;
    cruise_id: string;
    file_name: string;
    file_type: "text";
    raw_text: string;
    parsed_at: string;
  }[];
  events: (ExtractedEvent & {
    id: string;
    source_file_id: string;
    reviewed: boolean;
    crew_ready_at: string | null;
  })[];
  assignments: {
    event_id: string;
    crew_member_id: string;
    call_offset_minutes: number;
    status: AssignmentStatus;
  }[];
};

const longDay = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "SATURDAY 2 JANUARY 2027": a day heading as ships print it. */
function dayHeading(isoDate: string): string {
  return longDay.format(new Date(`${isoDate}T00:00:00Z`)).replace(",", "").toUpperCase();
}

/** One schedule row. Used for the text and the snippet, so they always match. */
function printLine(line: DemoLine): string {
  const cells = [`${line.start} - ${line.end}`, line.venue, line.title, line.department];
  if (line.notes) cells.push(line.notes);
  return cells.join(" | ");
}

/** A whole schedule as text, with a heading whenever the day changes. */
function printSchedule(title: string, lines: readonly DemoLine[], cruiseStart: string): string {
  const printed = [`${DEMO_SHIP.toUpperCase()} | ${title.toUpperCase()}`];

  let currentDay = 0;
  for (const line of lines) {
    if (line.day !== currentDay) {
      currentDay = line.day;
      printed.push(
        "",
        dayHeading(addDays(cruiseStart, line.day - 1)),
        "Time | Venue | Activity | Department | Notes",
      );
    }
    printed.push(printLine(line));
  }
  return printed.join("\n");
}

/** Only our departments' lines become events. */
export function isDemoEvent(line: DemoLine): boolean {
  return DEMO_DEPARTMENT_NAMES.includes(line.department);
}

/** A line as a correct extraction returns it. */
export function toExtractedEvent(line: DemoLine, cruiseStart: string): ExtractedEvent {
  return {
    event_date: addDays(cruiseStart, line.day - 1),
    start_time: line.start,
    end_time: line.end,
    // Zero-padded HH:MM compares correctly as text.
    ends_next_day: line.end <= line.start,
    venue: line.venue,
    type: line.type ?? "other",
    title: line.title,
    department: line.department,
    notes: line.notes ?? null,
    source_snippet: printLine(line),
  };
}

/**
 * The whole demo, dated around today. Pure: the same inputs always give the
 * same rows. The caller supplies today (YYYY-MM-DD) and how to make ids
 * (crypto.randomUUID in the app, a counter in the tests).
 */
export function buildDemoCruise(input: { today: string; newId: () => string }): DemoCruise {
  const { today, newId } = input;

  // 1. The cruise, placed so that today is day DEMO_TODAY_DAY.
  const startDate = addDays(today, 1 - DEMO_TODAY_DAY);
  const cruiseId = newId();
  // A moment that has always passed: when the files were "added".
  const addedAt = `${addDays(startDate, -1)}T12:00:00.000Z`;

  // 2. Crew. The ids are kept by key, because the schedule refers to people
  //    by key.
  const people = (Object.keys(DEMO_CREW) as DemoCrewKey[]).map((key) => ({
    key,
    id: newId(),
    ...DEMO_CREW[key],
  }));
  const crewIdByKey = new Map(people.map((person) => [person.key, person.id] as const));

  function crewId(key: DemoCrewKey): string {
    const id = crewIdByKey.get(key);
    if (id === undefined) throw new Error(`Unknown demo crew member: ${key}`);
    return id;
  }

  // 3. The two sources: one extracted, one waiting for the visitor.
  const scheduleId = newId();
  const sources = [
    { id: scheduleId, name: DEMO_SCHEDULE_NAME, lines: DEMO_SCHEDULE },
    { id: newId(), name: DEMO_CHANGES_NAME, lines: DEMO_CHANGES },
  ].map(({ id, name, lines }) => ({
    id,
    cruise_id: cruiseId,
    file_name: name,
    file_type: "text" as const,
    raw_text: printSchedule(name, lines, startDate),
    parsed_at: addedAt,
  }));

  // 4. Events and their calls, from the first source only.
  const events: DemoCruise["events"] = [];
  const assignments: DemoCruise["assignments"] = [];

  for (const line of DEMO_SCHEDULE.filter(isDemoEvent)) {
    const eventId = newId();
    events.push({
      id: eventId,
      source_file_id: scheduleId,
      ...toExtractedEvent(line, startDate),
      reviewed: true,
      crew_ready_at: line.ready ? addedAt : null,
    });

    for (const key of line.crew ?? []) {
      assignments.push({
        event_id: eventId,
        crew_member_id: crewId(key),
        call_offset_minutes: line.call ?? 0,
        status: line.day <= DEMO_LAST_ACCEPTED_DAY ? "accepted" : "draft",
      });
    }
  }

  return {
    departmentNames: DEMO_DEPARTMENT_NAMES.map((name) => ({ name })),
    guidelines: DEMO_GUIDELINES,
    cruise: {
      id: cruiseId,
      ship: DEMO_SHIP,
      start_date: startDate,
      end_date: addDays(startDate, DEMO_TOTAL_DAYS - 1),
      itinerary_notes: "An invented cruise for the demo. Change anything you like.",
    },
    crew: people.map(({ id, name, crew_group, role }) => ({
      id,
      name,
      crew_group,
      role,
      contact: null,
    })),
    cruiseCrew: people.map(({ id }) => ({ cruise_id: cruiseId, crew_member_id: id })),
    daysOff: people.map(({ id, dayOff }) => ({
      cruise_id: cruiseId,
      crew_member_id: id,
      day: addDays(startDate, dayOff - 1),
    })),
    sources,
    events,
    assignments,
  };
}