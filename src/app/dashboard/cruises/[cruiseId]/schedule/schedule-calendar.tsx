import { formatTimes } from "@/lib/extraction/event-format";
import type { DaySummary, EventSummary } from "@/lib/scheduling/schedule-overview";

import { AcceptDayButton } from "./accept-day-button";
import { formatShortDay } from "./day-format";
import { EventPreview, eventPreviewId, type EventPreviewData } from "./event-preview";
import { StatusLabel } from "./status-label";

type Previews = ReadonlyMap<string, EventPreviewData>;

function EventCard({
  cruiseId,
  summary,
  preview,
}: {
  cruiseId: string;
  summary: EventSummary;
  preview?: EventPreviewData;
}) {
  const { event } = summary;

  // A <button> may only hold inline content, so the lines are block spans.
  const content = (
    <>
      <span className="block text-xs tabular-nums text-muted-foreground">
        {formatTimes(event.start_time, event.end_time, event.ends_next_day)}
      </span>
      <span className="block text-sm font-medium leading-snug">{event.title}</span>
      <span className="flex items-center justify-between gap-2">
        <StatusLabel status={summary.status} />
        {summary.crewCount > 0 && (
          <span className="text-xs text-muted-foreground">{summary.crewCount} crew</span>
        )}
      </span>
    </>
  );

  const cardClass = "w-full space-y-1 rounded-md border bg-card p-2 text-left";

  if (!preview) {
    return (
      <li>
        <div className={cardClass}>{content}</div>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        popoverTarget={eventPreviewId(event.id)}
        className={`${cardClass} cursor-pointer hover:bg-muted/50`}
      >
        {content}
      </button>
           <EventPreview cruiseId={cruiseId} summary={summary} data={preview} />
    </li>
  );
}

function DayColumn({
  cruiseId,
  day,
  dayNumber,
  previews,
}: {
  cruiseId: string;
  day: DaySummary;
  dayNumber: number;
  previews: Previews;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border p-2">
      <header className="space-y-1 border-b pb-2">
        <p className="text-xs text-muted-foreground">Day {dayNumber}</p>
        <h3 className="text-sm font-medium">{formatShortDay(day.date)}</h3>
        {day.status !== "no_events" && <StatusLabel status={day.status} />}

        {/* No drafts, no button: there's nothing to accept. */}
        {day.draftCount > 0 && (
          <div className="pt-1">
            <AcceptDayButton cruiseId={cruiseId} day={day.date} blocked={day.hasError} />
          </div>
        )}
      </header>

      {day.events.length === 0 ? (
        <p className="text-xs text-muted-foreground">No events</p>
      ) : (
        <ul className="space-y-2">
          {day.events.map((summary) => (
            <EventCard
              key={summary.event.id}
              cruiseId={cruiseId}
              summary={summary}
              preview={previews.get(summary.event.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

type ScheduleCalendarProps = {
  cruiseId: string;
  days: DaySummary[];
  /** Day number of the first column within the cruise (Day 1 = first day). */
  firstDayNumber: number;
  /** Details and crew for each event, keyed by event id. */
  previews: Previews;
};

export function ScheduleCalendar({
  cruiseId,
  days,
  firstDayNumber,
  previews,
}: ScheduleCalendarProps) {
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
          <DayColumn
            key={day.date}
            cruiseId={cruiseId}
            day={day}
            dayNumber={firstDayNumber + index}
            previews={previews}
          />
        ))}
      </div>
    </div>
  );
}