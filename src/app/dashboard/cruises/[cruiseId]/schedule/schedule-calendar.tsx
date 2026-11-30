import { formatTimes } from "@/lib/extraction/event-format";
import type { DaySummary, EventSummary } from "@/lib/scheduling/schedule-overview";

import { formatShortDay } from "./day-format";
import { StatusLabel } from "./status-label";

function EventCard({ summary }: { summary: EventSummary }) {
  const { event } = summary;

  return (
    <li className="space-y-1 rounded-md border bg-card p-2">
      <p className="text-xs tabular-nums text-muted-foreground">
        {formatTimes(event.start_time, event.end_time, event.ends_next_day)}
      </p>
      <p className="text-sm font-medium leading-snug">{event.title}</p>
      <div className="flex items-center justify-between gap-2">
        <StatusLabel status={summary.status} />
        {summary.crewCount > 0 && (
          <span className="text-xs text-muted-foreground">{summary.crewCount} crew</span>
        )}
      </div>
    </li>
  );
}

function DayColumn({ day, dayNumber }: { day: DaySummary; dayNumber: number }) {
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border p-2">
      <header className="space-y-1 border-b pb-2">
        <p className="text-xs text-muted-foreground">Day {dayNumber}</p>
        <h3 className="text-sm font-medium">{formatShortDay(day.date)}</h3>
        {day.status !== "no_events" && <StatusLabel status={day.status} />}
      </header>

      {day.events.length === 0 ? (
        <p className="text-xs text-muted-foreground">No events</p>
      ) : (
        <ul className="space-y-2">
          {day.events.map((summary) => (
            <EventCard key={summary.event.id} summary={summary} />
          ))}
        </ul>
      )}
    </section>
  );
}

type ScheduleCalendarProps = {
  days: DaySummary[];
  /** Day number of the first column within the cruise (Day 1 = first day). */
  firstDayNumber: number;
};

export function ScheduleCalendar({ days, firstDayNumber }: ScheduleCalendarProps) {
  if (days.length === 0) {
    return <p className="text-sm text-muted-foreground">This cruise has no days to show.</p>;
  }

  return (
    <div className="overflow-x-auto pb-2">
      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(10rem, 1fr))` }}
      >
        {days.map((day, index) => (
          <DayColumn key={day.date} day={day} dayNumber={firstDayNumber + index} />
        ))}
      </div>
    </div>
  );
}