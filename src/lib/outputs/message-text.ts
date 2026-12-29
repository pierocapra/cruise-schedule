import { formatShortDay } from "../day-format";
import { callLabel, emptyDayLabel, eventTimes, groupByCall, type EmptyDayLabel } from "./labels";
import type { PersonDayOutput, PublishedDay, PublishedEvent } from "./published-schedule";

/** One emoji per kind of line, always the same, so crew learn to scan for them. */
const ICON = {
  date: "📅",
  call: "🔔",
  time: "🕒",
  venue: "📍",
  note: "📝"
} as const;

/** WhatsApp bold. A * inside the text would end the bold early, so it is removed. */
function bold(text: string): string {
  return `*${text.replaceAll("*", "").trim()}*`;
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

const EMPTY_DAY_TEXT: Record<EmptyDayLabel, string> = {
  "To be confirmed": "⏳ To be confirmed",
  "Day off": "🌴 Day off",
  "No calls": "No calls",
};

function emptyDayText(day: { dayOff?: boolean; draftCount: number }): string {
  return EMPTY_DAY_TEXT[emptyDayLabel(day)];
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
/** The call sheet for the crew group: every event, with who is called when. */
export function callSheetText(day: PublishedDay): string {
  const blocks = day.events.map(({ event, crew }) =>
    [
      bold(event.title),
      ...detailLines(event),
      ...groupByCall(crew).map(({ label, names }) => `${ICON.call} ${label}: ${names.join(", ")}`),
    ].join("\n"),
  );

  return [
    bold(`Call sheet · ${formatShortDay(day.date)}`),
    ...(blocks.length > 0 ? blocks : [emptyDayText(day)]),
  ].join("\n\n");
}

/**
 * Opens WhatsApp with the message written; the sender picks who gets it.
 * Not the shorter wa.me: it redirects here and breaks the emoji on the way.
 */
export function whatsAppLink(text: string): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
}