import { notFound } from "next/navigation";

import { BackLink, TextLink } from "@/components/links";
import { requireUser } from "@/lib/auth";
import { crewGroupLabel } from "@/lib/crew/crew-schema";
import { formatDuration } from "@/lib/scheduling/event-screen";
import { buildPersonSchedule, listSchedulePeople } from "@/lib/scheduling/person-schedule";

import { formatDayMonth } from "@/lib/day-format";
import { loadSchedule } from "../../load-schedule";
import { PersonSelect } from "../../person-select";

import { PersonDayRow } from "./person-day-row";

type PersonContentProps = {
  params: Promise<{ cruiseId: string; crewMemberId: string }>;
};

export async function PersonContent({ params }: PersonContentProps) {
  const { cruiseId, crewMemberId } = await params;
  const { supabase } = await requireUser();

  const result = await loadSchedule(supabase, cruiseId);

  if (result.status === "not_found") {
    notFound();
  }
  if (result.status === "error") {
    console.error("PersonContent: load failed", { cruiseId, crewMemberId, error: result.error });
    return (
      <p className="text-destructive">Could not load this schedule. Please refresh the page.</p>
    );
  }

  const { cruise, events, assignments, crew, onBoardIds, daysOff, issues } = result.data;

  const member = crew.find((candidate) => candidate.id === crewMemberId);
  if (!member) {
    notFound();
  }

  const cruisePath = `/dashboard/cruises/${cruise.id}`;
  const { days, totals, callsOutsideDates } = buildPersonSchedule({
    crewMemberId: member.id,
    startDate: cruise.start_date,
    endDate: cruise.end_date,
    events,
    assignments,
    daysOff,
    issues,
  });
  const people = listSchedulePeople({ crew, onBoardIds, assignments, viewingId: member.id });

  const stats = [
    { label: "Calls", value: String(totals.calls) },
    { label: "Hours", value: formatDuration(totals.minutes) },
    { label: "Days worked", value: String(totals.daysWorked) },
    { label: "Days off", value: String(totals.daysOff) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink href={`${cruisePath}/schedule`}>Back to schedule</BackLink>
        <PersonSelect cruiseId={cruise.id} groups={people} currentId={member.id} />
      </div>

      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-lg border p-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold">{member.name}</h1>
          <p className="text-sm text-muted-foreground">
            {[
              crewGroupLabel(member.crew_group),
              member.role,
              `${formatDayMonth(cruise.start_date)} – ${formatDayMonth(cruise.end_date)}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-xs text-muted-foreground">{stat.label}</dt>
              <dd className="text-lg font-semibold tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </header>

      {!onBoardIds.has(member.id) && (
        <p className="rounded-md border p-3 text-sm">
          {member.name} isn&apos;t on board this cruise.{" "}
          <TextLink href={`${cruisePath}/crew`}>Go to Crew on board</TextLink>
        </p>
      )}

      {callsOutsideDates > 0 && (
        <p className="rounded-md border p-3 text-sm">
          {callsOutsideDates === 1 ? "1 call is" : `${callsOutsideDates} calls are`} on events
          outside the cruise dates, so not shown here.{" "}
          <TextLink href={`${cruisePath}/review`}>Check on Review</TextLink>
        </p>
      )}

     <p className="text-xs text-muted-foreground">
        Hours run from each call time to the end of the event (1 hour if it has no end time).
        They&apos;re for information: your daily target isn&apos;t checked automatically.
        {totals.untimedCalls > 0 &&
            ` Not counted: ${totals.untimedCalls} ${
            totals.untimedCalls === 1 ? "call" : "calls"
            } on events with no start time.`}
      </p>

      <ul className="divide-y overflow-hidden rounded-lg border">
        {days.map((day) => (
            <PersonDayRow key={day.date} cruiseId={cruise.id} name={member.name} day={day} />
        ))}
        </ul>

      <p className="text-xs text-muted-foreground">
        To add {member.name} to an event or change a call time, open the event. Days off are set on{" "}
        <TextLink href={`${cruisePath}/crew`}>Crew on board</TextLink>.
      </p>
    </div>
  );
}