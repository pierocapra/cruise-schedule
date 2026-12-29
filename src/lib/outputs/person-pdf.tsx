import { Document, StyleSheet, Text, View } from "@react-pdf/renderer";

import { formatShortDay } from "../day-format";
import { callLabel, emptyDayLabel } from "./labels";
import { COLORS, EventDetails, Icon, PdfPage } from "./pdf-parts";
import type { PersonDayOutput } from "./published-schedule";

const styles = StyleSheet.create({
  day: { flexDirection: "row", marginBottom: 14 },
  dayName: {
    width: 78,
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
    color: COLORS.teal,
  },
  calls: {
    flex: 1,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.teal,
    paddingLeft: 12,
  },
  empty: { borderLeftColor: COLORS.tealLight, color: COLORS.muted },
  call: { flexDirection: "row", marginBottom: 10 },
  callTime: { flexDirection: "row", width: 84 },
  callLabel: { flex: 1, fontFamily: "Helvetica-Bold", fontSize: 12 },
  callEvent: { flex: 1 },
  eventTitle: { fontFamily: "Helvetica-Bold", fontSize: 12 },
});

/** One day of one person, as buildPublishedSchedule gives it. */
export type PersonPdfDay = { date: string; person: PersonDayOutput };

function DayBlock({ date, person }: PersonPdfDay) {
  if (person.calls.length === 0) {
    return (
      <View style={styles.day} wrap={false}>
        <Text style={styles.dayName}>{formatShortDay(date)}</Text>
        <View style={{ ...styles.calls, ...styles.empty }}>
          <Text>{emptyDayLabel(person)}</Text>
        </View>
      </View>
    );
  }

  return (
    // wrap={false}: a day moves to the next page whole, never cut in half.
    <View style={styles.day} wrap={false}>
      <Text style={styles.dayName}>{formatShortDay(date)}</Text>
      <View style={styles.calls}>
        {person.calls.map(({ event, call }) => (
          <View key={event.id} style={styles.call}>
            <View style={styles.callTime}>
              <Icon name="bell" />
              <Text style={styles.callLabel}>{callLabel(call)}</Text>
            </View>
            <View style={styles.callEvent}>
              <Text style={styles.eventTitle}>{event.title}</Text>
              <EventDetails event={event} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

type PersonDocumentProps = {
  ship: string | null;
  name: string;
  groupLabel: string;
  days: PersonPdfDay[];
};

/** One person's schedule as a PDF: the days follow each other on the page. */
export function personDocument({ ship, name, groupLabel, days }: PersonDocumentProps) {
  return (
    <Document title={`Schedule for ${name}`}>
      <PdfPage title={name} aside={[groupLabel, ship].filter(Boolean).join(" · ")}>
        {days.map((day) => (
          <DayBlock key={day.date} {...day} />
        ))}
      </PdfPage>
    </Document>
  );
}