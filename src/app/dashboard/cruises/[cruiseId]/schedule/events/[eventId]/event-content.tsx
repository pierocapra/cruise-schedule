import Link from "next/link";
import { notFound } from "next/navigation";

import { BackLink, TextLink } from "@/components/links";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { crewGroupLabel } from "@/lib/crew/crew-schema";
import { formatEventDate, formatTimes } from "@/lib/extraction/event-format";
import { suggestCallOffset } from "@/lib/scheduling/call-offset";
import { groupCrewByEvent } from "@/lib/scheduling/event-crew";
import {
  type AddableCrewMember,
  callOffsetLabel,
  formatDuration,
  listAddableCrew,
  neighbourEvents,
} from "@/lib/scheduling/event-screen";
import {
  DAYS_PER_PAGE,
  buildScheduleOverview,
  listDays,
} from "@/lib/scheduling/schedule-overview";

import { loadSchedule } from "../../load-schedule";
import { StatusLabel } from "../../status-label";

import { AddCrewButton, ReadyButton, RemoveCrewButton } from "./crew-buttons";

import { CallTimeSelect } from "./call-time-select";

const navLinkClass = "rounded-md border px-2 py-1 text-sm hover:bg-muted";

function count(n: number, one: string, many: string): string {
  return n === 1 ? `1 ${one}` : `${n} ${many}`;
}

/** The hint beside each person in Add crew. */
function availability(member: AddableCrewMember): { text: string; warn: boolean } {
  const warnings: string[] = [];
  if (member.dayOff) warnings.push("Day off");
  if (member.clashes.length > 0) {
    const [first] = member.clashes;
    const more = member.clashes.length > 1 ? ` (+${member.clashes.length - 1} more)` : "";
    warnings.push(`Clashes with ${first.title} ${first.times}${more}`);
  }
  if (warnings.length > 0) return { text: warnings.join(" · "), warn: true };

  return {
    text:
      member.minutesThatDay === 0
        ? "Free · nothing else that day"
        : `Free · ${formatDuration(member.minutesThatDay)} so far that day`,
    warn: false,
  };
}

type EventContentProps = {
  params: Promise<{ cruiseId: string; eventId: string }>;
};

export async function EventContent({ params }: EventContentProps) {
  const { cruiseId, eventId } = await params;
  const { supabase } = await requireUser();

  const result = await loadSchedule(supabase, cruiseId);

  if (result.status === "not_found") {
    notFound();
  }
  if (result.status === "error") {
    console.error("EventContent: load failed", { cruiseId, eventId, error: result.error });
    return <p className="text-destructive">Could not load this event. Please refresh the page.</p>;
  }

  const { cruise, events, assignments, crew, onBoardIds, daysOff, issues } = result.data;

  const event = events.find((candidate) => candidate.id === eventId);
  if (!event) {
    notFound();
  }

  const schedulePath = `/dashboard/cruises/${cruise.id}/schedule`;

  // Back to the week page this event is on.
  const dayIndex = listDays(cruise.start_date, cruise.end_date).indexOf(event.event_date);
  const backHref =
    dayIndex === -1 ? schedulePath : `${schedulePath}?week=${Math.floor(dayIndex / DAYS_PER_PAGE) + 1}`;

  // The event's status, exactly as the calendar shows it.
  const overview = buildScheduleOverview({
    startDate: cruise.start_date,
    endDate: cruise.end_date,
    events,
    assignments,
    issues,
  });
  const summary = overview.days
    .flatMap((day) => day.events)
    .find((candidate) => candidate.event.id === event.id);

  const eventCrew = groupCrewByEvent({ events, assignments, crew, issues }).get(event.id) ?? [];
  const groupById = new Map(crew.map((member) => [member.id, member.crew_group] as const));

  const draftCount = eventCrew.filter((member) => member.status === "draft").length;
  const openProblems = eventCrew.reduce(
    (total, member) => total + member.problems.filter((problem) => problem.open).length,
    0,
  );

  // Unreviewed events take no new crew (addAssignment refuses), so no list.
  const addable = event.reviewed
    ? listAddableCrew({
        event,
        callOffsetMinutes: suggestCallOffset(eventCrew.map((member) => member.callOffsetMinutes)),
        events,
        assignments,
        crew,
        onBoardIds,
        daysOff,
      })
    : [];

  const { previous, next } = neighbourEvents(events, event.id);

  const summaryParts = [count(eventCrew.length, "crew", "crew")];
  if (draftCount > 0) summaryParts.push(count(draftCount, "draft", "drafts"));
  if (openProblems > 0) summaryParts.push(count(openProblems, "problem", "problems"));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink href={backHref}>Back to schedule</BackLink>
        <nav aria-label="Other events" className="flex gap-2">
          {previous ? (
            <Link href={`${schedulePath}/events/${previous.id}`} className={navLinkClass}>
              ‹ Previous event
            </Link>
          ) : (
            <span className={`${navLinkClass} opacity-50`}>‹ Previous event</span>
          )}
          {next ? (
            <Link href={`${schedulePath}/events/${next.id}`} className={navLinkClass}>
              Next event ›
            </Link>
          ) : (
            <span className={`${navLinkClass} opacity-50`}>Next event ›</span>
          )}
        </nav>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold">{event.title}</h1>
          <p className="text-sm text-muted-foreground">
            {[
              formatEventDate(event.event_date),
              formatTimes(event.start_time, event.end_time, event.ends_next_day),
              event.venue,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-3 text-sm">
            {summary && <StatusLabel status={summary.status} />}
            <span className="text-muted-foreground">{summaryParts.join(" · ")}</span>
          </div>
          {/* Ready only means something while there are drafts to check. */}
          {(draftCount > 0 || event.crew_ready_at) && (
            <ReadyButton cruiseId={cruise.id} eventId={event.id} ready={Boolean(event.crew_ready_at)} />
          )}
        </div>
      </header>

      {!event.reviewed && (
        <p className="rounded-md border p-3 text-sm">
          This event hasn&apos;t been reviewed yet, so crew can&apos;t be added and Accept day is
          blocked.{" "}
          <TextLink href={`/dashboard/cruises/${cruise.id}/review`}>Go to Review</TextLink>
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
        <div className="min-w-0 space-y-6">
          <section className="space-y-2">
            <h2 className="text-base font-semibold">Crew on this event</h2>

            {eventCrew.length === 0 ? (
              <p className="text-sm text-muted-foreground">No crew on this event yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Group</TableHead>
                    <TableHead>Called at</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>
                      <span className="sr-only">Remove</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {eventCrew.map((member) => {
                    const group = groupById.get(member.crewMemberId);
                    return (
                      <TableRow key={member.assignmentId} className="align-top">
                        <TableCell className="whitespace-normal">
                          <p className="font-medium">{member.name}</p>
                          {member.problems.map((problem, index) => (
                            <p
                              key={index}
                              className={
                                problem.open
                                  ? "text-xs text-destructive"
                                  : "text-xs text-muted-foreground"
                              }
                            >
                              {problem.open
                                ? problem.message
                                : `Accepted anyway: ${problem.message.toLowerCase()}`}
                            </p>
                          ))}
                        </TableCell>
                        <TableCell className="whitespace-normal text-sm">
                          {[group ? crewGroupLabel(group) : null, member.role]
                            .filter(Boolean)
                            .join(" · ")}
                        </TableCell>
                        <TableCell className="text-sm">
                          <CallTimeSelect
                            cruiseId={cruise.id}
                            assignmentId={member.assignmentId}
                            name={member.name}
                            offsetMinutes={member.callOffsetMinutes}
                            startTime={event.start_time}
                          />
                        </TableCell>
                        <TableCell>
                          <StatusLabel status={member.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <RemoveCrewButton
                            cruiseId={cruise.id}
                            assignmentId={member.assignmentId}
                            name={member.name}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </section>

          {event.reviewed && (
            <section className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold">Add crew</h2>
                <p className="text-xs text-muted-foreground">On board this cruise, not on this event</p>
              </div>

              {addable.length === 0 ? (
                <p className="text-sm text-muted-foreground">Everyone on board is on this event.</p>
              ) : (
                <ul className="divide-y rounded-md border">
                  {addable.map((member) => {
                    const hint = availability(member);
                    return (
                      <li
                        key={member.crewMemberId}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                      >
                        <span>
                          <span className="font-medium">{member.name}</span>
                          <span className="text-muted-foreground">
                            {" · "}
                            {[crewGroupLabel(member.crewGroup), member.role].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                                                <span className="flex items-center gap-3">
                          <span
                            className={
                              hint.warn
                                ? "text-xs text-amber-700 dark:text-amber-400"
                                : "text-xs text-emerald-700 dark:text-emerald-400"
                            }
                          >
                            {hint.text}
                          </span>
                          <AddCrewButton
                            cruiseId={cruise.id}
                            eventId={event.id}
                            crewMemberId={member.crewMemberId}
                            name={member.name}
                            warn={hint.warn}
                          />
                        </span>
                      </li>
                      
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          <p className="text-xs text-muted-foreground">
            Changing a call time or the crew turns those calls back into drafts until the day is
            accepted again.
          </p>
        <p className="text-xs text-muted-foreground">
            Mark ready once you&apos;ve checked this event&apos;s crew. Any change to the crew
            clears it. Accept day still accepts the whole day, ready or not.
          </p>
        </div>

        <aside className="space-y-6">
          <section className="space-y-3 rounded-lg border p-4">
            <h2 className="text-base font-semibold">Event details</h2>
            <div>
              <p className="text-xs font-medium text-muted-foreground">When</p>
              <p className="text-sm">
                {formatEventDate(event.event_date)} ·{" "}
                {formatTimes(event.start_time, event.end_time, event.ends_next_day)}
              </p>
            </div>
            {event.venue && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">Venue</p>
                <p className="text-sm">{event.venue}</p>
              </div>
            )}
            {event.notes && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">Notes</p>
                <p className="whitespace-pre-line text-sm">{event.notes}</p>
              </div>
            )}
            <TextLink href={`/dashboard/cruises/${cruise.id}/review`}>Edit on Review →</TextLink>
          </section>

          <section className="space-y-2 rounded-lg border p-4 text-sm">
            <h2 className="text-xs font-medium text-muted-foreground">Checks</h2>
            <p>
              {openProblems === 0
                ? "No open problems on this event."
                : `${count(openProblems, "open problem", "open problems")}: see the crew list.`}
            </p>
            <p className="text-muted-foreground">
              Staffing isn&apos;t checked automatically: compare this crew with your scheduling
              guidelines.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}