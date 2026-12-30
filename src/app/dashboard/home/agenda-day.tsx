import Link from "next/link";

import { inclusiveDayCount } from "@/lib/dates";
import { formatShortDay } from "@/lib/day-format";
import { formatTimes } from "@/lib/extraction/event-format";
import type { DaySummary } from "@/lib/scheduling/schedule-overview";

import { StatusLabel } from "../cruises/[cruiseId]/schedule/status-label";

function dayHeading(date: string, today: string): string {
  const label = formatShortDay(date);
  if (date === today) return `Today · ${label}`;
  if (inclusiveDayCount(today, date) === 2) return `Tomorrow · ${label}`;
  return label;
}

type AgendaDayProps = {
  cruiseId: string;
  day: DaySummary;
  today: string;
  /** Venue by event id (the day summary doesn't carry it). */
  venues: ReadonlyMap<string, string | null>;
};

/** Every event of one day; each row opens the event page. */
export function AgendaDay({ cruiseId, day, today, venues }: AgendaDayProps) {
  return (
    <section className="rounded-xl border bg-card">
      <h2 className="border-b px-4 py-3 font-medium">{dayHeading(day.date, today)}</h2>

      {day.events.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">No events</p>
      ) : (
        <ul className="divide-y">
          {day.events.map(({ event, status, crewCount }) => {
            const venue = venues.get(event.id);

            return (
              <li key={event.id}>
                <Link
                  href={`/dashboard/cruises/${cruiseId}/schedule/events/${event.id}`}
                  className="flex items-start justify-between gap-4 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="min-w-0 space-y-0.5">
                    <span className="block text-sm font-medium">{event.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      <span className="tabular-nums">
                        {formatTimes(event.start_time, event.end_time, event.ends_next_day)}
                      </span>
                      {venue && ` · ${venue}`}
                    </span>
                  </span>
                  <span className="shrink-0 space-y-0.5 text-right">
                    <StatusLabel status={status} />
                    {crewCount > 0 && (
                      <span className="block text-xs text-muted-foreground">{crewCount} crew</span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}