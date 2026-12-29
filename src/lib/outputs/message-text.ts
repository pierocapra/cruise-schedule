import { formatShortDay } from "../day-format";
import { formatTimes } from "../extraction/event-format";
import type { CallTime } from "../scheduling/event-crew";
import type { PersonDayOutput, PublishedDay, PublishedEvent } from "./published-schedule";

/** WhatsApp bold. A * inside the text would end the bold early, so it is removed. */
function bold(text: string): string {
  return `*${text.replaceAll("*", "").trim()}*`;
}

function callLabel(call: CallTime | null): string {
  if (call === null) return "Time to be confirmed";
  return call.dayBefore ? `${call.time} (day before)` : call.time;
}

/** "10:00–11:00 · Theatre"; empty when the event has neither. */
function eventDetails(event: PublishedEvent): string {
  const hasTime = event.start_time !== null || event.end_time !== null;
  const times = hasTime
    ? formatTimes(event.start_time, event.end_time, event.ends_next_day)
    : null;
  return [times, event.venue].filter(Boolean).join(" · ");
}

/** The lines under an event's title: when and where, then the note. */
function detailLines(event: PublishedEvent): string[] {
  const details = eventDetails(event);
  const notes = event.notes?.trim();
  return [...(details ? [details] : []), ...(notes ? [`Note: ${notes}`] : [])];
}

/**
 * What to say when there is nothing to list. Never "No calls" while there
 * are drafts: the person may well be working, it just isn't final yet.
 */
function emptyDayText(day: { dayOff?: boolean; draftCount: number }): string {
  if (day.draftCount > 0) return "To be confirmed";
  return day.dayOff ? "Day off" : "No calls";
}

/** One person's message for one day. */
export function personDayText(person: PersonDayOutput, date: string): string {
  const blocks = person.calls.map(({ event, call }) =>
    [`${bold(callLabel(call))} ${event.title}`, ...detailLines(event)].join("\n"),
  );

  return [
    bold(`${person.name} · ${formatShortDay(date)}`),
    ...(blocks.length > 0 ? blocks : [emptyDayText(person)]),
  ].join("\n\n");
}

/** One person's message for the whole cruise: a block per day, a line per call. */
export function personCruiseText(days: readonly PublishedDay[], crewMemberId: string): string {
  const blocks: string[] = [];
  let name = "";

  for (const day of days) {
    const person = day.people.find((candidate) => candidate.crewMemberId === crewMemberId);
    if (!person) continue;
    name = person.name;

    const lines = person.calls.flatMap(({ event, call }) => {
      const details = eventDetails(event);
      const notes = event.notes?.trim();
      return [
        `${callLabel(call)} ${event.title}${details ? ` (${details})` : ""}`,
        ...(notes ? [`Note: ${notes}`] : []),
      ];
    });

    blocks.push(
      [
        bold(formatShortDay(day.date)),
        ...(lines.length > 0 ? lines : [emptyDayText(person)]),
      ].join("\n"),
    );
  }

  if (blocks.length === 0) return "";
  return [bold(`${name} · Cruise schedule`), ...blocks].join("\n\n");
}

/** The call sheet for the crew group: every event, with who is called when. */
export function callSheetText(day: PublishedDay): string {
  const blocks = day.events.map(({ event, crew }) => {
    // The crew is already in call order, so the map keeps that order.
    const namesByCall = new Map<string, string[]>();
    for (const member of crew) {
      const label = callLabel(member.call);
      const names = namesByCall.get(label);
      if (names) {
        names.push(member.name);
      } else {
        namesByCall.set(label, [member.name]);
      }
    }

    return [
      bold(event.title),
      ...detailLines(event),
      ...[...namesByCall].map(([label, names]) => `${label}: ${names.join(", ")}`),
    ].join("\n");
  });

  return [
    bold(`Call sheet · ${formatShortDay(day.date)}`),
    ...(blocks.length > 0 ? blocks : [emptyDayText(day)]),
  ].join("\n\n");
}

/** Opens WhatsApp with the message written; the sender picks who gets it. */
export function whatsAppLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}