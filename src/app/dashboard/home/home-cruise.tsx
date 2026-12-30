import { TextLink } from "@/components/links";
import { formatDayMonth } from "@/lib/day-format";
import {
  cruisePosition,
  pickAgendaDays,
  pickNextStep,
  type CruisePosition,
} from "@/lib/home/home-summary";
import { buildScheduleOverview } from "@/lib/scheduling/schedule-overview";

import type { ScheduleData } from "../cruises/[cruiseId]/schedule/load-schedule";
import { AgendaDay } from "./agenda-day";
import { CruiseStrip } from "./cruise-strip";
import { NextStepCard } from "./next-step-card";

function positionLabel(position: CruisePosition): string {
  switch (position.phase) {
    case "current":
      return `Day ${position.dayNumber} of ${position.totalDays}`;
    case "upcoming":
      return position.daysUntil === 1
        ? "Starts tomorrow"
        : `Starts in ${position.daysUntil} days`;
    case "finished":
      return "Finished";
  }
}

type HomeCruiseProps = {
  data: Pick<ScheduleData, "cruise" | "events" | "assignments" | "onBoardIds" | "issues">;
  today: string;
};

/** Home for one cruise. Loads nothing, so it only depends on what it is given. */
export function HomeCruise({ data, today }: HomeCruiseProps) {
  const { cruise, events, assignments, onBoardIds, issues } = data;

  const { days } = buildScheduleOverview({
    startDate: cruise.start_date,
    endDate: cruise.end_date,
    events,
    assignments,
    issues,
  });

  const nextStep = pickNextStep({
    days,
    eventCount: events.length,
    unreviewedCount: events.filter((event) => !event.reviewed).length,
    onBoardCount: onBoardIds.size,
    today,
  });

  const agendaDays = pickAgendaDays(days, today);
  const venues = new Map(events.map((event) => [event.id, event.venue]));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-primary">
            {positionLabel(cruisePosition(cruise, today))}
          </p>
          <h1 className="text-2xl font-semibold">{cruise.ship ?? "No ship set"}</h1>
          <p className="text-sm text-muted-foreground">
            {formatDayMonth(cruise.start_date)} – {formatDayMonth(cruise.end_date)}
          </p>
        </div>
        <p className="flex gap-4 text-sm">
          <TextLink href={`/dashboard/cruises/${cruise.id}`}>Open cruise</TextLink>
          <TextLink href="/dashboard/cruises">All cruises</TextLink>
        </p>
      </header>

      <NextStepCard step={nextStep} cruiseId={cruise.id} />

      <CruiseStrip cruiseId={cruise.id} days={days} today={today} />

      {agendaDays.length > 0 && (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {agendaDays.map((day) => (
            <AgendaDay
              key={day.date}
              cruiseId={cruise.id}
              day={day}
              today={today}
              venues={venues}
            />
          ))}
        </div>
      )}
    </div>
  );
}