import type { CrewGroup } from "../crew/crew-schema";
import type { ExtractedEvent } from "../extraction/event-schema";

// The made-up cruise behind "Try the demo", as plain data. Everything here is
// invented. Nothing has a real date: days are numbered from 1, and
// demo-cruise.ts turns them into dates around today.

export const DEMO_SHIP = "MS Demo Voyager";
export const DEMO_TOTAL_DAYS = 8;

/** Which day of the cruise is today: two days behind it, five ahead. */
export const DEMO_TODAY_DAY = 3;

/** Calls up to this day are accepted, later ones are drafts. Tomorrow is accepted, so Outputs has something to send. */
export const DEMO_LAST_ACCEPTED_DAY = 4;

export const DEMO_DEPARTMENT_NAMES = ["Production Theatre", "Production Cast"];

export const DEMO_GUIDELINES = [
  "Production shows need the full cast, the full band and all technicians.",
  "Sound checks need the performers and the sound technician.",
  "Costume maintenance is done by two dancers. Rotate them, so it isn't always the same two.",
  "Aim for 2 to 3 hours of work per person per day.",
].join("\n");

type DemoPerson = {
  name: string;
  crew_group: CrewGroup;
  role: string;
  /** The day of the cruise this person has off. */
  dayOff: number;
};

export const DEMO_CREW = {
  maya: { name: "Maya Collins", crew_group: "cast", role: "Lead singer", dayOff: 3 },
  theo: { name: "Theo Hartley", crew_group: "cast", role: "Lead singer", dayOff: 3 },
  priya: { name: "Priya Nair", crew_group: "cast", role: "Dance captain", dayOff: 7 },
  luca: { name: "Luca Ferrante", crew_group: "cast", role: "Dancer", dayOff: 7 },
  chloe: { name: "Chloe Bennett", crew_group: "cast", role: "Dancer", dayOff: 5 },
  mateo: { name: "Mateo Rivas", crew_group: "cast", role: "Dancer", dayOff: 5 },
  daniel: { name: "Daniel Okafor", crew_group: "band", role: "Band leader, keys", dayOff: 4 },
  sofia: { name: "Sofia Lindqvist", crew_group: "band", role: "Bass", dayOff: 4 },
  owen: { name: "Owen Pritchard", crew_group: "band", role: "Drums", dayOff: 4 },
  hannah: { name: "Hannah Weiss", crew_group: "tech", role: "Stage manager", dayOff: 5 },
  marcus: { name: "Marcus Reid", crew_group: "tech", role: "Sound technician", dayOff: 4 },
  aiko: { name: "Aiko Tanaka", crew_group: "tech", role: "Lighting technician", dayOff: 5 },
} satisfies Record<string, DemoPerson>;

export type DemoCrewKey = keyof typeof DEMO_CREW;

const SINGERS: DemoCrewKey[] = ["maya", "theo"];
const DANCERS: DemoCrewKey[] = ["priya", "luca", "chloe", "mateo"];
const CAST: DemoCrewKey[] = [...SINGERS, ...DANCERS];
const BAND: DemoCrewKey[] = ["daniel", "sofia", "owen"];
const TECH: DemoCrewKey[] = ["hannah", "marcus", "aiko"];
const EVERYONE: DemoCrewKey[] = [...CAST, ...BAND, ...TECH];

/**
 * One line of the ship's schedule. Lines from DEMO_DEPARTMENT_NAMES become
 * events; the others are only there for the AI to leave out.
 */
export type DemoLine = {
  day: number;
  start: string;
  end: string;
  venue: string;
  title: string;
  department: string;
  notes?: string;
  /** Only used when the line becomes an event; missing = "other". */
  type?: ExtractedEvent["type"];
  crew?: DemoCrewKey[];
  /** Minutes before the start that the crew is called; missing = 0. */
  call?: number;
  /** The manager has marked this event's crew as checked. */
  ready?: boolean;
};

export const DEMO_SCHEDULE_NAME = "Entertainment schedule";

/** The first source: already extracted, reviewed and staffed. In time order. */
export const DEMO_SCHEDULE: DemoLine[] = [
  // Day 1: embarkation
  { day: 1, start: "13:00", end: "16:00", venue: "Lido Deck", title: "Welcome aboard music", department: "Live Music" },
  { day: 1, start: "15:00", end: "16:00", venue: "Theatre", title: "Tech check - Welcome Show", department: "Production Theatre", type: "tech_call", crew: TECH },
  { day: 1, start: "17:00", end: "17:45", venue: "Theatre", title: "Crew safety drill", department: "Production Theatre", notes: "Mandatory", crew: EVERYONE },
  { day: 1, start: "18:00", end: "19:00", venue: "Lido Deck", title: "Sail-away party", department: "Cruise Staff" },
  { day: 1, start: "21:00", end: "21:45", venue: "Theatre", title: "Welcome Show", department: "Production Theatre", type: "show", crew: [...SINGERS, ...BAND, ...TECH], call: 30 },

  // Day 2: first production show
  { day: 2, start: "10:00", end: "10:45", venue: "Atrium", title: "Morning trivia", department: "Cruise Staff" },
  { day: 2, start: "11:00", end: "12:00", venue: "Theatre", title: "Cast rehearsal - Neon Nights", department: "Production Cast", type: "rehearsal", crew: [...CAST, "hannah"] },
  { day: 2, start: "16:00", end: "16:45", venue: "Theatre", title: "Sound check - Neon Nights", department: "Production Theatre", type: "tech_call", crew: [...SINGERS, ...BAND, "marcus"] },
  { day: 2, start: "19:30", end: "20:30", venue: "Theatre", title: "Neon Nights (early show)", department: "Production Theatre", type: "show", crew: EVERYONE, call: 45 },
  { day: 2, start: "21:30", end: "22:30", venue: "Theatre", title: "Neon Nights (late show)", department: "Production Theatre", type: "show", crew: EVERYONE, call: 15 },

  // Day 3: today
  { day: 3, start: "10:00", end: "11:00", venue: "Wardrobe", title: "Costume maintenance", department: "Production Cast", crew: ["priya", "luca"] },
  { day: 3, start: "14:00", end: "15:00", venue: "Atrium", title: "Art auction", department: "Guest Services" },
  { day: 3, start: "15:00", end: "16:00", venue: "Theatre", title: "Band rehearsal", department: "Production Theatre", type: "rehearsal", crew: [...BAND, "marcus"] },
  { day: 3, start: "20:00", end: "21:00", venue: "Theatre", title: "Guest comedian", department: "Guest Entertainment" },
  { day: 3, start: "22:30", end: "00:30", venue: "Lido Deck", title: "Deck party", department: "Production Theatre", notes: "Dancers in white. Moves to the Atrium if it rains.", type: "show", crew: ["chloe", "mateo", ...BAND, "marcus", "aiko"], call: 30 },

  // Day 4: tomorrow, the day Outputs opens on
  { day: 4, start: "11:00", end: "12:30", venue: "Theatre", title: "Cast rehearsal - Harbour Lights", department: "Production Cast", notes: "Character shoes", type: "rehearsal", crew: [...CAST, "hannah"] },
  { day: 4, start: "13:30", end: "14:15", venue: "Atrium", title: "Napkin folding", department: "Guest Services" },
  { day: 4, start: "15:00", end: "16:00", venue: "Theatre", title: "Tech call - Harbour Lights", department: "Production Theatre", notes: "Lighting cues only", type: "tech_call", crew: ["hannah", "aiko"] },
  { day: 4, start: "17:00", end: "17:45", venue: "Theatre", title: "Backstage tour", department: "Production Theatre", notes: "20 guests, meet at the stage door", crew: ["priya", "hannah"], call: 15 },
  { day: 4, start: "20:30", end: "21:30", venue: "Theatre", title: "Guest magician", department: "Guest Entertainment" },

  // Day 5: the first drafts. Chloe's day off: the one problem to fix.
  { day: 5, start: "11:00", end: "11:45", venue: "Atrium", title: "Dance class with the cast", department: "Production Cast", crew: ["luca", "chloe"], call: 15 },
  { day: 5, start: "15:30", end: "16:30", venue: "Lido Deck", title: "Poolside band", department: "Live Music" },
  { day: 5, start: "17:00", end: "17:45", venue: "Starlight Lounge", title: "Sound check - Cabaret Night", department: "Production Theatre", type: "tech_call", crew: [...SINGERS, ...BAND, "marcus"] },
  { day: 5, start: "21:00", end: "22:00", venue: "Starlight Lounge", title: "Cabaret Night", department: "Production Theatre", type: "show", crew: [...SINGERS, ...BAND, "marcus"], call: 30 },

  // Day 6: second production show
  { day: 6, start: "10:00", end: "10:45", venue: "Atrium", title: "Morning trivia", department: "Cruise Staff" },
  { day: 6, start: "14:00", end: "15:00", venue: "Theatre", title: "Dress rehearsal - Harbour Lights", department: "Production Theatre", type: "rehearsal", crew: EVERYONE, call: 30, ready: true },
  { day: 6, start: "19:30", end: "20:30", venue: "Theatre", title: "Harbour Lights (early show)", department: "Production Theatre", type: "show", crew: EVERYONE, call: 45 },
  { day: 6, start: "21:30", end: "22:30", venue: "Theatre", title: "Harbour Lights (late show)", department: "Production Theatre", type: "show", crew: EVERYONE, call: 15 },

  // Day 7
  { day: 7, start: "10:00", end: "11:00", venue: "Wardrobe", title: "Costume maintenance", department: "Production Cast", crew: ["chloe", "mateo"] },
  { day: 7, start: "14:00", end: "15:00", venue: "Crow's Nest", title: "Whisky tasting", department: "Guest Services" },
  { day: 7, start: "16:00", end: "16:45", venue: "Theatre", title: "Sound check - Farewell Show", department: "Production Theatre", type: "tech_call", crew: [...SINGERS, ...BAND, "marcus"] },
  { day: 7, start: "21:00", end: "21:45", venue: "Theatre", title: "Farewell Show", department: "Production Theatre", type: "show", crew: [...SINGERS, "chloe", "mateo", ...BAND, ...TECH], call: 30 },

  // Day 8: disembarkation
  { day: 8, start: "08:00", end: "10:00", venue: "Atrium", title: "Farewell music", department: "Live Music" },
  { day: 8, start: "10:00", end: "11:00", venue: "Theatre", title: "Stage reset", department: "Production Theatre", type: "tech_call", crew: TECH },
];

export const DEMO_CHANGES_NAME = "Late changes";

/**
 * The second source: not extracted yet, so the visitor can press Extract.
 * Its events get no crew here: that is what Draft with AI is for.
 */
export const DEMO_CHANGES: DemoLine[] = [
  { day: 5, start: "14:00", end: "14:45", venue: "Atrium", title: "Scarf tying", department: "Guest Services" },
  { day: 5, start: "18:15", end: "18:45", venue: "Atrium", title: "Meet the singers", department: "Production Cast", notes: "Photos with guests" },
  { day: 6, start: "11:00", end: "11:30", venue: "Theatre", title: "Microphone check - Harbour Lights", department: "Production Theatre", type: "tech_call" },
  { day: 7, start: "12:00", end: "12:45", venue: "Lido Deck", title: "Ice carving", department: "Cruise Staff" },
  { day: 7, start: "17:15", end: "18:00", venue: "Theatre", title: "Farewell Show run-through", department: "Production Cast", type: "rehearsal" },
];