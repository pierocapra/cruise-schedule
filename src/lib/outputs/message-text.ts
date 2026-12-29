import { formatShortDay } from "../day-format";
import { formatTimes } from "../extraction/event-format";
import type { CallTime } from "../scheduling/event-crew";
import type { PersonDayOutput, PublishedDay, PublishedEvent } from "./published-schedule";

/** One emoji per kind of line, always the same, so crew learn to scan for them. */
const ICON = {
  date: "📅",
  call: "🔔",
  time: "🕒",
  venue: "📍",
  note: "📝",
  dayOff: "🌴",
  pending: "⏳",
} as const;

/** WhatsApp bold. A * inside the text would end the bold early, so it is removed. */
function bold(text: string): string {
  return `*${text.replaceAll("*", "").trim()}*`;
}

function callLabel(call: CallTime | null): string {
  if (call === null) return "Time to be confirmed";
  return call.dayBefore ? `${call.time} (day before)` : call.time;
}

/** "10:00–11:00", or null when the event has no times. */
function eventTimes(event: PublishedEvent): string | null {
  if (event.start_time === null && event.end_time === null) return null;
  return formatTimes(event.start_time, event.end_time, event.ends_next_day);
}

function noteLines(event: PublishedEvent): string[] {
  const notes = event.notes?.trim();
  return notes ? [`${ICON.note} Note: ${notes}`] : [];
}

/** The lines under an event's title: when and where, then the note. */
function detailLines(event: PublishedEvent): string[] {
  const times = eventTimes(event);
  const details = [
    times && `${ICON.time} ${times}`,
    event.venue && `${ICON.venue} ${event.venue}`,
  ].filter(Boolean);

  return [...(details.length > 0 ? [details.join("  ")] : []), ...noteLines(event)];
}

/**
 * What to say when there is nothing to list. Never "No calls" while there
 * are drafts: the person may well be working, it just isn't final yet.
 */
function emptyDayText(day: { dayOff?: boolean; draftCount: number }): string {
  if (day.draftCount > 0) return `${ICON.pending} To be confirmed`;
  return day.dayOff ? `${ICON.dayOff} Day off` : "No calls";
}

/** One person's message for one day. */
export function personDayText(person: PersonDayOutput, date: string): string {
  const blocks = person.calls.map(({ event, call }) =>
    [`${ICON.call} ${bold(callLabel(call))} ${event.title}`, ...detailLines(event)].join("\n"),
  );

  return [
    `${ICON.date} ${bold(`${person.name} · ${formatShortDay(date)}`)}`,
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
      // One line per call, so the times and venue stay plain.
      const details = [eventTimes(event), event.venue].filter(Boolean).join(" · ");
      return [
        `${ICON.call} ${callLabel(call)} ${event.title}${details ? ` (${details})` : ""}`,
        ...noteLines(event),
      ];
    });

    blocks.push(
      [
        `${ICON.date} ${bold(formatShortDay(day.date))}`,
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
      ...[...namesByCall].map(([label, names]) => `${ICON.call} ${label}: ${names.join(", ")}`),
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