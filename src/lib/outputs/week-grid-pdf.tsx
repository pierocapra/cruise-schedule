import { Document, StyleSheet, Text, View } from "@react-pdf/renderer";

import { formatDayMonth, formatShortDay } from "../day-format";
import { DAYS_PER_PAGE } from "../scheduling/schedule-overview";
import { emptyDayLabel, eventTimes, groupByCall } from "./labels";
import { COLORS, PdfPage } from "./pdf-parts";
import type { PublishedDay, SheetEvent } from "./published-schedule";

// The page's line height is made for 11 pt text, so each small text sets its own.
const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  // flexBasis 0: every column gets the same width, whatever is in it.
  column: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingHorizontal: 3 },
  dayName: {
    backgroundColor: COLORS.tealLight,
    borderRadius: 4,
    paddingVertical: 4,
    marginBottom: 8,
    fontFamily: "Helvetica-Bold",
    fontSize: 10,
    lineHeight: 1.2,
    textAlign: "center",
    color: COLORS.teal,
  },
  event: {
    borderLeftWidth: 2,
    borderLeftColor: COLORS.teal,
    paddingLeft: 5,
    marginBottom: 11,
  },
  eventTitle: { fontFamily: "Helvetica-Bold", fontSize: 9, lineHeight: 1.2 },
  details: { marginTop: 1, fontSize: 7.5, lineHeight: 1.25, color: COLORS.muted },
  call: { flexDirection: "row", flexWrap: "wrap", marginTop: 3 },
  callTime: {
    marginRight: 3,
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    lineHeight: 1.3,
    color: COLORS.teal,
  },
  name: { marginRight: 2, fontSize: 8, lineHeight: 1.3 },
  empty: { fontSize: 8, lineHeight: 1.25, textAlign: "center", color: COLORS.muted },
});

function EventCard({ event, crew }: SheetEvent) {
  const details = [eventTimes(event), event.venue].filter(Boolean).join(" · ");

  return (
    // wrap={false}: an event is never cut in half between two pages.
    <View style={styles.event} wrap={false}>
      <Text style={styles.eventTitle}>{event.title}</Text>
      {details ? <Text style={styles.details}>{details}</Text> : null}
      {groupByCall(crew).map(({ label, names }) => (
        <View key={label} style={styles.call}>
          <Text style={styles.callTime}>{label}</Text>
          {/* One Text per name, so a name moves to the next line whole. */}
          {names.map((name, index) => (
            <Text key={`${name}-${index}`} style={styles.name}>
              {index < names.length - 1 ? `${name},` : name}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** The whole crew's schedule for the board: a landscape page per week, a column per day. */
export function weekGridDocument({ ship, days }: { ship: string | null; days: PublishedDay[] }) {
  const weeks: PublishedDay[][] = [];
  for (let start = 0; start < days.length; start += DAYS_PER_PAGE) {
    weeks.push(days.slice(start, start + DAYS_PER_PAGE));
  }

  return (
    <Document title="Weekly grid">
      {weeks.map((week) => {
        const first = week[0].date;
        const last = week[week.length - 1].date;
        // A short last week keeps the same column width as the full weeks before it.
        const blanks = Array.from({ length: weeks[0].length - week.length }, (_, i) => i);

        return (
          <PdfPage
            key={first}
            title={
              first === last
                ? formatShortDay(first)
                : `${formatDayMonth(first)} – ${formatDayMonth(last)}`
            }
            aside={ship}
            landscape
          >
            {/* fixed: the day names come back if a busy week needs a second page. */}
            <View style={styles.row} fixed>
              {week.map((day) => (
                <View key={day.date} style={styles.column}>
                  <Text style={styles.dayName}>{formatShortDay(day.date)}</Text>
                </View>
              ))}
              {blanks.map((blank) => (
                <View key={blank} style={styles.column} />
              ))}
            </View>

            <View style={styles.row}>
              {week.map((day) => (
                <View key={day.date} style={styles.column}>
                  {day.events.length === 0 ? (
                    <Text style={styles.empty}>{emptyDayLabel(day)}</Text>
                  ) : (
                    day.events.map((entry) => <EventCard key={entry.event.id} {...entry} />)
                  )}
                </View>
              ))}
              {blanks.map((blank) => (
                <View key={blank} style={styles.column} />
              ))}
            </View>
          </PdfPage>
        );
      })}
    </Document>
  );
}