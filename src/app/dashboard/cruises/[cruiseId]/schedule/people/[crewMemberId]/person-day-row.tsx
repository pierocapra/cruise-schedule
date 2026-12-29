import { TextLink } from "@/components/links";
import { formatTimes } from "@/lib/extraction/event-format";
import { formatDuration } from "@/lib/scheduling/event-screen";
import type { PersonCall, PersonDay } from "@/lib/scheduling/person-schedule";
import { cn } from "@/lib/utils";

import { formatShortDay } from "@/lib/day-format";
import { RemoveCrewButton } from "../../events/[eventId]/crew-buttons";
import { StatusLabel } from "../../status-label";

function count(n: number, word: string): string {
  return n === 1 ? `1 ${word}` : `${n} ${word}s`;
}

/** The line under the date: "3 h 15 min", "Day off · 2 calls · 3 h 15 min". */
function daySummary(day: PersonDay): string {
  const parts: string[] = [];
  if (day.dayOff) parts.push("Day off");
  if (day.dayOff && day.calls.length > 0) parts.push(count(day.calls.length, "call"));
  if (day.minutes > 0) parts.push(formatDuration(day.minutes));
  return parts.join(" · ");
}

function DayStatusLabel({ day }: { day: PersonDay }) {
  switch (day.status) {
    case "problem":
      return <StatusLabel status="problem" text={count(day.problemCount, "problem")} />;
    case "draft":
      return <StatusLabel status="draft" text={count(day.draftCount, "draft")} />;
    case "accepted":
      return <StatusLabel status="accepted" />;
    case "day_off":
    case "no_calls":
      return null;
  }
}

function CallRow({
  cruiseId,
  name,
  call,
}: {
  cruiseId: string;
  name: string;
  call: PersonCall;
}) {
  const { event } = call;
  const hasOpenProblem = call.problems.some((problem) => problem.open);

  return (
    <li className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm sm:grid-cols-[5rem_minmax(0,1fr)_5rem_5rem]">
      <div className="tabular-nums">
        <p className={cn("font-semibold", hasOpenProblem && "text-destructive")}>
          {call.call ? call.call.time : "No time"}
        </p>
        {call.call?.dayBefore && <p className="text-xs text-muted-foreground">day before</p>}
      </div>

      <div>
        <TextLink href={`/dashboard/cruises/${cruiseId}/schedule/events/${event.id}`}>
          {event.title}
        </TextLink>
        <p className="text-xs tabular-nums text-muted-foreground">
          {event.start_time === null
            ? "The event has no start time"
            : `Event ${formatTimes(event.start_time, event.end_time, event.ends_next_day)}`}
        </p>
        {call.problems.map((problem, index) => (
          <p
            key={index}
            className={problem.open ? "text-xs text-destructive" : "text-xs text-muted-foreground"}
          >
            {problem.open ? problem.message : `Accepted anyway: ${problem.message}`}
          </p>
        ))}
      </div>

      {/* Phone: status and Remove share a line under the event.
          sm and up: "contents" drops this wrapper, so they become columns 3 and 4. */}
      <div className="col-start-2 flex items-center justify-between gap-3 sm:contents">
        <div>
          <StatusLabel status={hasOpenProblem ? "problem" : call.status} />
        </div>
        {/* Accepted and fine: change it on the event page, not by a stray click here. */}
        {(call.status === "draft" || hasOpenProblem) && (
          <div className="sm:text-right">
            <RemoveCrewButton
              cruiseId={cruiseId}
              assignmentId={call.assignmentId}
              name={name}
              eventTitle={event.title}
            />
          </div>
        )}
      </div>
    </li>
  );
}

type PersonDayRowProps = {
  cruiseId: string;
  name: string;
  day: PersonDay;
};

export function PersonDayRow({ cruiseId, name, day }: PersonDayRowProps) {
  const summary = daySummary(day);

  return (
    <li
      className={cn(
        "grid grid-cols-1 gap-x-6 gap-y-3 p-4 md:grid-cols-[9rem_minmax(0,1fr)_6rem]",
        day.calls.length === 0 && "bg-muted/40",
        day.status === "problem" && "bg-destructive/5",
      )}
    >
      <div>
        <h2 className="text-sm font-semibold">{formatShortDay(day.date)}</h2>
        {summary && <p className="text-xs text-muted-foreground">{summary}</p>}
      </div>

      {day.calls.length === 0 ? (
        <p className="text-sm text-muted-foreground">No calls</p>
      ) : (
        <ul className="space-y-3">
          {day.calls.map((call) => (
            <CallRow key={call.assignmentId} cruiseId={cruiseId} name={name} call={call} />
          ))}
        </ul>
      )}

      <div className="flex items-start">
        <DayStatusLabel day={day} />
      </div>
    </li>
  );
}