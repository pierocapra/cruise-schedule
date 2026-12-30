import type { CruiseDates } from "../cruises/previous-cruise";
import { inclusiveDayCount } from "../dates";
import type { DaySummary } from "../scheduling/schedule-overview";

// ISO dates (YYYY-MM-DD) compare correctly as plain strings throughout.

export type CruisePosition =
  | { phase: "current"; dayNumber: number; totalDays: number }
  | { phase: "upcoming"; daysUntil: number }
  | { phase: "finished" };

/** The one thing Home asks the manager to do next. */
export type NextStep =
  | { kind: "add_schedule" }
  | { kind: "review_events"; count: number }
  | { kind: "add_crew" }
  | { kind: "staff_events"; count: number }
  | { kind: "fix_problems"; count: number }
  | { kind: "accept_drafts"; count: number }
  | { kind: "send_schedules"; day: string }
  | { kind: "create_cruise" };

/** Where today falls in a cruise. */
export function cruisePosition(cruise: CruiseDates, today: string): CruisePosition {
  if (today < cruise.start_date) {
    return {
      phase: "upcoming",
      daysUntil: inclusiveDayCount(today, cruise.start_date) - 1,
    };
  }
  if (today > cruise.end_date) return { phase: "finished" };

  return {
    phase: "current",
    dayNumber: inclusiveDayCount(cruise.start_date, today),
    totalDays: inclusiveDayCount(cruise.start_date, cruise.end_date),
  };
}

/**
 * The cruise Home is about: the one on now, else the next to start, else the
 * last to finish. Two cruises can share the turnaround day; the one that
 * starts then wins, because the other one is ending.
 */
export function pickHomeCruise<T extends CruiseDates>(
  cruises: readonly T[],
  today: string,
): T | null {
  const started = cruises.filter((cruise) => cruise.start_date <= today);

  const current = started
    .filter((cruise) => cruise.end_date >= today)
    .sort((a, b) => b.start_date.localeCompare(a.start_date));
  if (current.length > 0) return current[0];

  const upcoming = cruises
    .filter((cruise) => cruise.start_date > today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
  if (upcoming.length > 0) return upcoming[0];

  // Nothing on now or ahead, so every started cruise has finished.
  return started.sort((a, b) => b.end_date.localeCompare(a.end_date))[0] ?? null;
}

/**
 * The days Home lists in full: today and tomorrow, or the first two days of
 * a cruise that hasn't started. Fewer at the end of the cruise.
 */
export function pickAgendaDays(
  days: readonly DaySummary[],
  today: string,
): DaySummary[] {
  return days.filter((day) => day.date >= today).slice(0, 2);
}

/**
 * The first unfinished job, in the order the work is done. Crew gaps,
 * problems and drafts count only from today on: a gap on a day that has
 * passed can't be fixed and would hide the real next step.
 */
export function pickNextStep(input: {
  days: readonly DaySummary[];
  eventCount: number;
  unreviewedCount: number;
  onBoardCount: number;
  today: string;
}): NextStep {
  const remaining = input.days.filter((day) => day.date >= input.today);
  if (remaining.length === 0) return { kind: "create_cruise" };

  if (input.eventCount === 0) return { kind: "add_schedule" };

  // Every unreviewed event counts, whatever its date: one is enough to
  // block Draft with AI.
  if (input.unreviewedCount > 0) {
    return { kind: "review_events", count: input.unreviewedCount };
  }

  if (input.onBoardCount === 0) return { kind: "add_crew" };

  const withoutCrew = remaining
    .flatMap((day) => day.events)
    .filter((event) => event.status === "no_crew").length;
  if (withoutCrew > 0) return { kind: "staff_events", count: withoutCrew };

  // One issue can touch two days: a Set counts it once.
  const problems = new Set(remaining.flatMap((day) => day.issues)).size;
  if (problems > 0) return { kind: "fix_problems", count: problems };

  const drafts = remaining.reduce((sum, day) => sum + day.draftCount, 0);
  if (drafts > 0) return { kind: "accept_drafts", count: drafts };

  // Crew get their calls the day before. On the last day there is no
  // tomorrow left to send, so the next job is the next cruise.
  const nextDay = remaining.find((day) => day.date > input.today);
  return nextDay
    ? { kind: "send_schedules", day: nextDay.date }
    : { kind: "create_cruise" };
}