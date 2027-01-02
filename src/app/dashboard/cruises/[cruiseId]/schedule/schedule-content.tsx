import Link from "next/link";
import { notFound } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { groupCrewByEvent } from "@/lib/scheduling/event-crew";
import { listSchedulePeople } from "@/lib/scheduling/person-schedule";
import {
  DAYS_PER_PAGE,
  buildScheduleOverview,
  pickWeekIndex,
  splitIntoWeeks,
} from "@/lib/scheduling/schedule-overview";

import type { EventPreviewData } from "./event-preview";
import { loadSchedule } from "./load-schedule";
import { PersonSelect } from "./person-select";
import { ScheduleCalendar } from "./schedule-calendar";
import { SchedulePanel } from "./schedule-panel";
import { ScheduleTotals } from "./schedule-totals";
import { WeekNav } from "./week-nav";

const { supabase, user } = await requireUser();

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatDate(isoDate: string): string {
  return dateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

type ScheduleContentProps = {
  params: Promise<{ cruiseId: string }>;
  searchParams: Promise<{ week?: string | string[] }>;
};

export async function ScheduleContent({ params, searchParams }: ScheduleContentProps) {
  const { cruiseId } = await params;
  const { week } = await searchParams;
  const { supabase } = await requireUser();

  const result = await loadSchedule(supabase, cruiseId);

  if (result.status === "not_found") {
    notFound();
  }

  if (result.status === "error") {
    console.error("ScheduleContent: load failed", { cruiseId, error: result.error });
    return (
      <p className="text-destructive">Could not load the schedule. Please refresh the page.</p>
    );
  }

  const { cruise, events, assignments, crew, onBoardIds, issues } = result.data;

  const overview = buildScheduleOverview({
    startDate: cruise.start_date,
    endDate: cruise.end_date,
    events,
    assignments,
    issues,
  });

  // Crew, call times and problems for each event's preview.
  const crewByEvent = groupCrewByEvent({ events, assignments, crew, issues });
  const previews = new Map<string, EventPreviewData>(
    events.map((event) => [event.id, { event, crew: crewByEvent.get(event.id) ?? [] }]),
  );

  // Today in UTC: close enough to the ship's date to pick a starting week.
  const today = new Date().toISOString().slice(0, 10);
  const weeks = splitIntoWeeks(overview.days.map((day) => day.date));
  const weekIndex = pickWeekIndex(weeks, week, today);
  const firstIndex = weekIndex * DAYS_PER_PAGE;
  const visibleDays = overview.days.slice(firstIndex, firstIndex + DAYS_PER_PAGE);

  const people = listSchedulePeople({ crew, onBoardIds, assignments });

  const nobodyAssigned = overview.totals.accepted + overview.totals.draft === 0;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="space-y-0.5">
          <h1 className="text-xl font-semibold">Schedule</h1>
          <p className="text-sm text-muted-foreground">
            {cruise.ship ?? "No ship set"} · {formatDate(cruise.start_date)} –{" "}
            {formatDate(cruise.end_date)}
          </p>
        </div>
        <ScheduleTotals totals={overview.totals} />
      </header>

      <SchedulePanel
        cruiseId={cruise.id}
        initialNotes={cruise.scheduling_notes}
        hasDrafts={overview.totals.draft > 0}
        startOpen={nobodyAssigned}
        isDemo={user.isDemo}
      />

      {overview.eventsOutsideDates > 0 && (
        <p className="text-sm">
          {overview.eventsOutsideDates === 1
            ? "1 event falls"
            : `${overview.eventsOutsideDates} events fall`}{" "}
          outside the cruise dates and isn&apos;t shown here.{" "}
          <Link href={`/dashboard/cruises/${cruise.id}/review`} className="underline">
            Check on Review
          </Link>
        </p>
      )}

      <section className="space-y-2" aria-label="Calendar">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          {weeks.length > 1 ? (
            <WeekNav
              cruiseId={cruise.id}
              weekIndex={weekIndex}
              weekCount={weeks.length}
              firstDay={weeks[weekIndex][0]}
              lastDay={weeks[weekIndex][weeks[weekIndex].length - 1]}
            />
          ) : (
            <span />
          )}
          {people.length > 0 && <PersonSelect cruiseId={cruise.id} groups={people} />}
        </div>
        <p className="text-xs text-muted-foreground">
          Staffing levels aren&apos;t checked: check the crew count on each event. Click an event
          for its crew and call times.
        </p>

        <ScheduleCalendar
          cruiseId={cruise.id}
          days={visibleDays}
          firstDayNumber={firstIndex + 1}
          previews={previews}
        />
      </section>
    </div>
  );
}