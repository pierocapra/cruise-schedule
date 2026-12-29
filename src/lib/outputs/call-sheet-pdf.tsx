import { Document, StyleSheet, Text, View } from "@react-pdf/renderer";

import { formatShortDay } from "../day-format";
import { emptyDayLabel, groupByCall } from "./labels";
import { COLORS, EventDetails, Icon, PdfPage } from "./pdf-parts";
import type { PublishedDay, SheetEvent } from "./published-schedule";

const styles = StyleSheet.create({
  event: {
    borderLeftWidth: 3,
    borderLeftColor: COLORS.teal,
    paddingLeft: 12,
    marginBottom: 18,
  },
  eventTitle: { fontFamily: "Helvetica-Bold", fontSize: 13, color: COLORS.teal },
  callRow: { flexDirection: "row", marginTop: 6 },
  callTime: { flexDirection: "row", width: 92, paddingTop: 2 },
  callLabel: { flex: 1, fontFamily: "Helvetica-Bold" },
  names: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start" },
  name: {
    backgroundColor: COLORS.tealLight,
    borderRadius: 4,
    paddingVertical: 2,
    paddingHorizontal: 6,
    marginRight: 5,
    marginBottom: 4,
  },
});

function EventBlock({ event, crew }: SheetEvent) {
  return (
    // wrap={false}: an event moves to the next page whole, never cut in half.
    <View style={styles.event} wrap={false}>
      <Text style={styles.eventTitle}>{event.title}</Text>
      <EventDetails event={event} />

      {groupByCall(crew).map(({ label, names }) => (
        <View key={label} style={styles.callRow}>
          <View style={styles.callTime}>
            <Icon name="bell" />
            <Text style={styles.callLabel}>{label}</Text>
          </View>
          <View style={styles.names}>
            {/* Two people can share a name, so the position is part of the key. */}
            {names.map((name, index) => (
              <Text key={`${name}-${index}`} style={styles.name}>
                {name}
              </Text>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * The call sheet as a PDF document: each day starts a new A4 page.
 * Called as a function, not used as <CallSheet />: renderToBuffer needs
 * the <Document> element itself.
 */
export function callSheetDocument({ ship, days }: { ship: string | null; days: PublishedDay[] }) {
  return (
    <Document title="Call sheet">
      {days.map((day) => (
        <PdfPage
          key={day.date}
          title={`Call sheet · ${formatShortDay(day.date)}`}
          aside={ship}
        >
          {day.events.length === 0 ? (
            <Text>{emptyDayLabel(day)}</Text>
          ) : (
            day.events.map((entry) => <EventBlock key={entry.event.id} {...entry} />)
          )}
        </PdfPage>
      ))}
    </Document>
  );
}