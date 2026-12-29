import { formatEventDate, formatTimes } from "@/lib/extraction/event-format";
import type { EventCrewMember } from "@/lib/scheduling/event-crew";
import type { EventSummary } from "@/lib/scheduling/schedule-overview";

import { ReadyButton } from "./events/[eventId]/crew-buttons";
import type { ScheduleEvent } from "./load-schedule";
import { StatusLabel } from "./status-label";

import { TextLink } from "@/components/links";

export type EventPreviewData = { 
  event: ScheduleEvent;
  crew: EventCrewMember[];
};

export function eventPreviewId(eventId: string): string {
  return `event-preview-${eventId}`;
}

function callLabel(member: EventCrewMember): string {
  if (member.call === null) return "No call time (the event has no start time)";

  const dayBefore = member.call.dayBefore ? " (day before)" : "";
  const offset =
    member.callOffsetMinutes === 0
      ? "at the start"
      : `${member.callOffsetMinutes} min before the start`;
  return `Call ${member.call.time}${dayBefore} · ${offset}`;
}

type EventPreviewProps = {
  cruiseId: string;
  summary: EventSummary;
  data: EventPreviewData;
};

/**
 * Read-only details for one event, shown with the browser's popover:
 * opened by the event card (popoverTarget), closed by Close, Escape or a
 * click outside.
 */
export function EventPreview({ cruiseId, summary, data }: EventPreviewProps) {
  const { event, crew } = data;
  const id = eventPreviewId(event.id);

  const details = [
    formatEventDate(event.event_date),
    formatTimes(event.start_time, event.end_time, event.ends_next_day),
    event.venue,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      id={id}
      popover="auto"
      aria-labelledby={`${id}-title`}
      className="m-auto max-h-[85vh] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border bg-background p-4 text-foreground shadow-lg backdrop:bg-black/40"
    >
      <div className="space-y-4">
        <header className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 id={`${id}-title`} className="text-base font-semibold leading-snug">
              {event.title}
            </h2>
            <p className="text-sm text-muted-foreground">{details}</p>
            <StatusLabel status={summary.status} />
          </div>
          <button
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            className="rounded-md border px-2 py-1 text-sm hover:bg-muted"
          >
            Close
          </button>
        </header>

        {event.notes && (
          <section className="space-y-1">
            <h3 className="text-xs font-medium text-muted-foreground">Notes</h3>
            <p className="whitespace-pre-line text-sm">{event.notes}</p>
          </section>
        )}

        <section className="space-y-1">
          <h3 className="text-xs font-medium text-muted-foreground">Crew ({crew.length})</h3>

          {crew.length === 0 ? (
            <p className="text-sm">No crew assigned yet.</p>
          ) : (
            <ul className="divide-y">
              {crew.map((member) => (
                <li key={member.assignmentId} className="space-y-1 py-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm">
                      <TextLink
                        href={`/dashboard/cruises/${cruiseId}/schedule/people/${member.crewMemberId}`}
                      >
                        {member.name}
                      </TextLink>
                      {member.role && (
                        <span className="text-muted-foreground"> · {member.role}</span>
                      )}
                    </p>
                    <StatusLabel status={member.status} />
                  </div>

                  <p className="text-xs tabular-nums text-muted-foreground">
                    {callLabel(member)}
                  </p>

                  {member.problems.map((problem, index) => (
                    <p
                      key={index}
                      className={
                        problem.open ? "text-xs text-destructive" : "text-xs text-muted-foreground"
                      }
                    >
                      {problem.open
                        ? problem.message
                        : `Accepted anyway: ${problem.message.toLowerCase()}`}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </section>
        <footer className="flex items-center justify-between gap-4 border-t pt-4">
          <TextLink href={`/dashboard/cruises/${cruiseId}/schedule/events/${event.id}`}>
            Open event →
          </TextLink>
          {/* Ready only matters while there are drafts to check. */}
          {crew.some((member) => member.status === "draft") && (
            <ReadyButton
              cruiseId={cruiseId}
              eventId={event.id}
              ready={Boolean(event.crew_ready_at)}
            />
          )}
        </footer>
      </div>
    </div>
  );
}