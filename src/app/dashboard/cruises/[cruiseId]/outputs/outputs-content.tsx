import { notFound } from "next/navigation";

import { TextLink } from "@/components/links";
import { requireUser } from "@/lib/auth";
import { formatShortDay } from "@/lib/day-format";
import { callSheetText, personCruiseText, personDayText } from "@/lib/outputs/message-text";
import {
  buildPublishedSchedule,
  pickOutputDay,
  type PublishedDay,
} from "@/lib/outputs/published-schedule";
import { DAYS_PER_PAGE, listDays } from "@/lib/scheduling/schedule-overview";

import { loadSchedule } from "../schedule/load-schedule";

import { DaySelect } from "./day-select";
import { MessageActions } from "./message-actions";
import { PdfLink } from "./pdf-link";

const messageClass = "whitespace-pre-wrap rounded-md bg-muted/50 p-3 font-sans text-sm";

function count(n: number, word: string): string {
  return n === 1 ? `1 ${word}` : `${n} ${word}s`;
}

/** Same rule as the message: never "No calls" while there are drafts. */
function summarize(callCount: number, draftCount: number, dayOff: boolean): string {
  if (callCount > 0) return count(callCount, "call");
  if (draftCount > 0) return "To be confirmed";
  return dayOff ? "Day off" : "No calls";
}

type PersonMessage = {
  id: string;
  name: string;
  groupLabel: string;
  summary: string;
  draftCount: number;
  text: string;
};

/** One row per person, for the chosen day or the whole cruise. */
function listMessages(days: PublishedDay[], wholeCruise: boolean): PersonMessage[] {
  // Every day lists the same people, so the first day gives the rows.
  return (days[0]?.people ?? []).map((person) => {
    const personDays = days.flatMap((day) =>
      day.people.filter((candidate) => candidate.crewMemberId === person.crewMemberId),
    );
    const callCount = personDays.reduce((sum, day) => sum + day.calls.length, 0);
    const draftCount = personDays.reduce((sum, day) => sum + day.draftCount, 0);

    return {
      id: person.crewMemberId,
      name: person.name,
      groupLabel: person.groupLabel,
      summary: summarize(callCount, draftCount, !wholeCruise && person.dayOff),
      draftCount,
      text: wholeCruise
        ? personCruiseText(days, person.crewMemberId)
        : personDayText(person, days[0].date),
    };
  });
}

type OutputsContentProps = {
  params: Promise<{ cruiseId: string }>;
  searchParams: Promise<{ day?: string | string[] }>;
};

export async function OutputsContent({ params, searchParams }: OutputsContentProps) {
  const { cruiseId } = await params;
  const { day: requestedDay } = await searchParams;
  const { supabase } = await requireUser();

  const result = await loadSchedule(supabase, cruiseId);

  if (result.status === "not_found") {
    notFound();
  }
  if (result.status === "error") {
    console.error("OutputsContent: load failed", { cruiseId, error: result.error });
    return <p className="text-destructive">Could not load the outputs. Please refresh the page.</p>;
  }

  const { cruise, events, assignments, crew, onBoardIds, daysOff } = result.data;
  const cruiseDays = listDays(cruise.start_date, cruise.end_date);

  // Today in UTC, as on the Schedule page.
  const today = new Date().toISOString().slice(0, 10);
  const wholeCruise = requestedDay === "all";
  const selectedDay = pickOutputDay(cruiseDays, requestedDay, today);

  if (selectedDay === null) {
    return <p className="text-sm text-muted-foreground">This cruise has no days to show.</p>;
  }

  const days = buildPublishedSchedule({
    days: wholeCruise ? cruiseDays : [selectedDay],
    events,
    assignments,
    crew,
    onBoardIds,
    daysOff,
  });
  const messages = listMessages(days, wholeCruise);
  const sheetText = days.map(callSheetText).join("\n\n\n");

  const draftCount = days.reduce((sum, day) => sum + day.draftCount, 0);
  const eventsLeftOut = days.flatMap((day) => day.eventsLeftOut);

  const week = Math.floor(cruiseDays.indexOf(selectedDay) / DAYS_PER_PAGE) + 1;
  const schedulePath = `/dashboard/cruises/${cruise.id}/schedule`;
  const scheduleHref = wholeCruise ? schedulePath : `${schedulePath}?week=${week}`;
  const outputsPath = `/dashboard/cruises/${cruise.id}/outputs`;
  const dayParam = wholeCruise ? "all" : selectedDay;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-0.5">
          <h1 className="text-xl font-semibold">Outputs</h1>
          <p className="text-sm text-muted-foreground">
            Send accepted calls to your crew:{" "}
            {wholeCruise ? "the whole cruise" : formatShortDay(selectedDay)}
          </p>
        </div>
        <DaySelect
          cruiseId={cruise.id}
          days={cruiseDays}
          current={wholeCruise ? "all" : selectedDay}
        />
      </header>

      {(draftCount > 0 || eventsLeftOut.length > 0) && (
        <div className="space-y-1 rounded-md border border-warning/50 bg-warning/10 p-3 text-sm">
          {draftCount > 0 && (
            <p>
              {draftCount === 1
                ? "1 call is still a draft, so it isn't included."
                : `${draftCount} calls are still drafts, so they aren't included.`}
            </p>
          )}
          {eventsLeftOut.length > 0 && (
            <p>
              {eventsLeftOut.length === 1
                ? "1 event has no accepted crew, so it isn't included: "
                : `${eventsLeftOut.length} events have no accepted crew, so they aren't included: `}
              {eventsLeftOut.map((event) => event.title).join(", ")}.
            </p>
          )}
          <TextLink href={scheduleHref}>Go to Schedule</TextLink>
        </div>
      )}

     <section className="space-y-3 rounded-lg border p-4">
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h2 className="text-base font-semibold">Call sheet for everyone</h2>
      <p className="text-xs text-muted-foreground">
        {wholeCruise ? "Every day of the cruise, one after the other" : "For your crew group chat"}
      </p>
    </div>
    <MessageActions
        text={sheetText}
        subject="the call sheet"
        whatsApp={!wholeCruise}
       pdfHref={`${outputsPath}/call-sheet?day=${dayParam}`}
    />
  </div>
  {wholeCruise ? (
        <details>
        <summary className="w-fit cursor-pointer text-xs text-muted-foreground hover:text-foreground">
            Show message
        </summary>
        <pre className={`mt-2 ${messageClass}`}>{sheetText}</pre>
        </details>
    ) : (
        <pre className={messageClass}>{sheetText}</pre>
    )}
    </section>

      {wholeCruise && (
        <section className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4">
            <div>
            <h2 className="text-base font-semibold">Weekly grid</h2>
            <p className="text-xs text-muted-foreground">
                To print for the board: one page per week, days across
            </p>
            </div>
            <PdfLink href={`${outputsPath}/week-grid?day=all`} subject="the weekly grid" />
        </section>
        )}
      <section className="space-y-3">
        <h2 className="text-base font-semibold">Individual schedules</h2>

        {messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nobody is on board yet.{" "}
            <TextLink href={`/dashboard/cruises/${cruise.id}/crew`}>Go to Crew on board</TextLink>
          </p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {messages.map((message) => (
              <li
                key={`${message.id}-${wholeCruise ? "all" : selectedDay}`}
                className="space-y-2 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{message.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {message.groupLabel} · {message.summary}
                    </p>
                    {message.draftCount > 0 && (
                      <p className="text-xs text-warning">
                        {count(message.draftCount, "draft")} not included
                      </p>
                    )}
                  </div>
                  <MessageActions
                    text={message.text}
                    subject={message.name}
                    whatsApp={!wholeCruise}
                    pdfHref={`${outputsPath}/person/${message.id}?day=${dayParam}`}
                  />
                </div>
                <details>
                  <summary className="w-fit cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                    Show message
                  </summary>
                  <pre className={`mt-2 ${messageClass}`}>{message.text}</pre>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}