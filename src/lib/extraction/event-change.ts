/** What, when and where an event is: changing any of these changes the schedule. */
const SCHEDULE_FIELDS = [
  "event_date",
  "start_time",
  "end_time",
  "ends_next_day",
  "venue",
  "type",
  "title",
] as const;

type ScheduleField = (typeof SCHEDULE_FIELDS)[number];

export type ScheduleFieldValues = Record<ScheduleField, string | boolean | null>;

function comparable(field: ScheduleField, value: string | boolean | null) {
  // The database returns times as HH:MM:SS; edits send HH:MM.
  if ((field === "start_time" || field === "end_time") && typeof value === "string") {
    return value.slice(0, 5);
  }
  return value;
}

/**
 * True when an edit changes the event itself (not just its notes). Only then
 * does a Review edit reset reviewed, accepted calls and Ready.
 */
export function changesSchedule(
  before: ScheduleFieldValues,
  after: ScheduleFieldValues,
): boolean {
  return SCHEDULE_FIELDS.some(
    (field) => comparable(field, before[field]) !== comparable(field, after[field]),
  );
}