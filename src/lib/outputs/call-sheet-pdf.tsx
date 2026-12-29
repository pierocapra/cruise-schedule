import {
  Circle,
  Document,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";

import { formatShortDay } from "../day-format";
import { emptyDayLabel, eventTimes, groupByCall } from "./labels";
import type { PublishedDay, SheetEvent } from "./published-schedule";

const COLORS = {
  text: "#15181d",
  muted: "#4b5563",
  teal: "#116466",
  tealLight: "#e3f0ef",
  bell: "#d97706",
  clock: "#2563eb",
  pin: "#dc2626",
  note: "#7c3aed",
} as const;

// Sizes are in points: 72 to an inch, so A4 is 595 × 842.
const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 56,
    paddingHorizontal: 40,
    fontFamily: "Helvetica",
    fontSize: 11,
    lineHeight: 1.4,
    color: COLORS.text,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.teal,
    borderRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 18,
    color: "#ffffff",
  },
  title: { fontFamily: "Helvetica-Bold", fontSize: 18 },
  event: {
    borderLeftWidth: 3,
    borderLeftColor: COLORS.teal,
    paddingLeft: 12,
    marginBottom: 18,
  },
  eventTitle: { fontFamily: "Helvetica-Bold", fontSize: 13, color: COLORS.teal },
  details: { flexDirection: "row", marginTop: 2 },
  iconLine: { flexDirection: "row", marginRight: 14 },
  icon: { marginRight: 5, marginTop: 1 },
  muted: { color: COLORS.muted },
  noteText: { flex: 1 },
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
  footer: {
    position: "absolute",
    bottom: 28,
    left: 40,
    right: 40,
    fontSize: 9,
    textAlign: "right",
    color: COLORS.muted,
  },
});

// The app's own icon shapes (Lucide, 24 × 24), drawn here because PDF fonts have no emoji.
const ICONS = {
  bell: {
    color: COLORS.bell,
    paths: [
      "M10.268 21a2 2 0 0 0 3.464 0",
      "M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326",
    ],
    circle: null,
  },
  clock: {
    color: COLORS.clock,
    paths: ["M12 6v6l4 2"],
    circle: { cx: 12, cy: 12, r: 10 },
  },
  pin: {
    color: COLORS.pin,
    paths: [
      "M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0",
    ],
    circle: { cx: 12, cy: 10, r: 3 },
  },
  note: {
    color: COLORS.note,
    paths: [
      "M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z",
      "M15 3v5a1 1 0 0 0 1 1h5",
    ],
    circle: null,
  },
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  const { color, paths, circle } = ICONS[name];

  return (
    <Svg viewBox="0 0 24 24" width={12} height={12} style={styles.icon}>
      {paths.map((d) => (
        <Path key={d} d={d} fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
      ))}
      {circle && <Circle {...circle} fill="none" stroke={color} strokeWidth={2.2} />}
    </Svg>
  );
}

function EventBlock({ event, crew }: SheetEvent) {
  const times = eventTimes(event);
  const notes = event.notes?.trim();

  return (
    // wrap={false}: an event moves to the next page whole, never cut in half.
    <View style={styles.event} wrap={false}>
      <Text style={styles.eventTitle}>{event.title}</Text>

      {times || event.venue ? (
        <View style={styles.details}>
          {times ? (
            <View style={styles.iconLine}>
              <Icon name="clock" />
              <Text style={styles.muted}>{times}</Text>
            </View>
          ) : null}
          {event.venue ? (
            <View style={styles.iconLine}>
              <Icon name="pin" />
              <Text style={styles.muted}>{event.venue}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {notes ? (
        <View style={styles.details}>
          <Icon name="note" />
          <Text style={styles.noteText}>{notes}</Text>
        </View>
      ) : null}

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
        <Page key={day.date} size="A4" style={styles.page}>
          {/* fixed: repeated at the top when a day needs a second page. */}
          <View style={styles.header} fixed>
            <Text style={styles.title}>Call sheet · {formatShortDay(day.date)}</Text>
            {ship ? <Text>{ship}</Text> : null}
          </View>

          {day.events.length === 0 ? (
            <Text>{emptyDayLabel(day)}</Text>
          ) : (
            day.events.map((entry) => <EventBlock key={entry.event.id} {...entry} />)
          )}

          <Text
            style={styles.footer}
            fixed
            render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          />
        </Page>
      ))}
    </Document>
  );
}