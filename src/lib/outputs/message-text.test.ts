import { describe, expect, it } from "vitest";

import { callSheetText, personCruiseText, personDayText, whatsAppLink } from "./message-text";
import type { PersonDayOutput, PublishedDay, PublishedEvent } from "./published-schedule";

const WED = "2027-01-06";
const THU = "2027-01-07";

function event(title: string, overrides: Partial<PublishedEvent> = {}): PublishedEvent {
  return {
    id: title,
    title,
    event_date: WED,
    start_time: "10:00:00",
    end_time: "11:00:00",
    ends_next_day: false,
    venue: "Theatre",
    notes: null,
    ...overrides,
  };
}

const drill = event("Crew safety drill");
const rehearsal = event("Rehearsal - new show", {
  start_time: "23:30:00",
  end_time: "00:30:00",
  ends_next_day: true,
  notes: "Character shoes",
});

const at = (time: string, dayBefore = false) => ({ time, dayBefore });

function jade(overrides: Partial<PersonDayOutput> = {}): PersonDayOutput {
  return {
    crewMemberId: "jade",
    name: "Jade Ferreira",
    groupLabel: "Cast",
    dayOff: false,
    calls: [],
    draftCount: 0,
    ...overrides,
  };
}

function day(overrides: Partial<PublishedDay> = {}): PublishedDay {
  return {
    date: WED,
    events: [],
    eventsLeftOut: [],
    people: [],
    draftCount: 0,
    ...overrides,
  };
}

const jadeCalls = [
  { event: drill, call: at("09:45") },
  { event: rehearsal, call: at("23:15") },
];

describe("personDayText", () => {
  it("writes each call with its details and note", () => {
    expect(personDayText(jade({ calls: jadeCalls }), WED)).toBe(
      `📅 *Jade Ferreira · Wed 6 Jan*

🔔 *09:45* Crew safety drill
🕒 10:00–11:00  📍 Theatre

🔔 *23:15* Rehearsal - new show
🕒 23:30–00:30 (+1 day)  📍 Theatre
📝 Note: Character shoes`,
    );
  });

  it("says day off or no calls when there is nothing", () => {
    expect(personDayText(jade({ dayOff: true }), WED)).toBe(
      "📅 *Jade Ferreira · Wed 6 Jan*\n\n🌴 Day off",
    );
    expect(personDayText(jade(), WED)).toBe("📅 *Jade Ferreira · Wed 6 Jan*\n\nNo calls");
  });

  it("never says no calls or day off while there are drafts", () => {
    expect(personDayText(jade({ draftCount: 1, dayOff: true }), WED)).toBe(
      "📅 *Jade Ferreira · Wed 6 Jan*\n\n⏳ To be confirmed",
    );
  });

  it("copes with no times, no venue and a call the day before", () => {
    const calls = [
      {
        event: event("Late set", { venue: null, start_time: "00:15:00", end_time: null }),
        call: at("23:45", true),
      },
      {
        event: event("Costume prep", { venue: null, start_time: null, end_time: null }),
        call: null,
      },
    ];

    expect(personDayText(jade({ calls }), WED)).toBe(
      `📅 *Jade Ferreira · Wed 6 Jan*

🔔 *23:45 (day before)* Late set
🕒 00:15

🔔 *Time to be confirmed* Costume prep`,
    );
  });
});

describe("callSheetText", () => {
  it("lists events with people grouped by call time", () => {
    const text = callSheetText(
      day({
        events: [
          {
            event: drill,
            crew: [
              { crewMemberId: "jade", name: "Jade Ferreira", call: at("09:45") },
              { crewMemberId: "marco", name: "Marco Benni", call: at("10:00") },
              { crewMemberId: "tom", name: "Tom Gibbs", call: at("10:00") },
            ],
          },
        ],
      }),
    );

    expect(text).toBe(
      `*Call sheet · Wed 6 Jan*

*Crew safety drill*
🕒 10:00–11:00  📍 Theatre
🔔 09:45: Jade Ferreira
🔔 10:00: Marco Benni, Tom Gibbs`,
    );
  });

  it("removes asterisks that would break the bold", () => {
    const text = callSheetText(
      day({
        events: [
          {
            event: event("Starlight *new*"),
            crew: [{ crewMemberId: "jade", name: "Jade", call: at("10:00") }],
          },
        ],
      }),
    );
    expect(text).toContain("\n*Starlight new*\n");
  });

  it("doesn't claim an empty day when everything is still a draft", () => {
    expect(callSheetText(day())).toContain("No calls");
    expect(callSheetText(day({ draftCount: 3 }))).toContain("To be confirmed");
  });
});

describe("personCruiseText", () => {
  it("has a block per day and a line per call", () => {
    const days = [
      day({ people: [jade({ calls: jadeCalls })] }),
      day({ date: THU, people: [jade({ dayOff: true })] }),
    ];

    expect(personCruiseText(days, "jade")).toBe(
      `*Jade Ferreira · Cruise schedule*

📅 *Wed 6 Jan*
🔔 09:45 Crew safety drill (10:00–11:00 · Theatre)
🔔 23:15 Rehearsal - new show (23:30–00:30 (+1 day) · Theatre)
📝 Note: Character shoes

📅 *Thu 7 Jan*
🌴 Day off`,
    );
  });

  it("is empty for someone who isn't in the schedule", () => {
    expect(personCruiseText([day()], "nobody")).toBe("");
  });
});

describe("whatsAppLink", () => {
  it("encodes line breaks, symbols and emoji", () => {
    expect(whatsAppLink("*Hi*\nR&B")).toBe("https://api.whatsapp.com/send?text=*Hi*%0AR%26B");
    expect(decodeURIComponent(whatsAppLink("📋 Hi"))).toBe(
      "https://api.whatsapp.com/send?text=📋 Hi",
    );
  });
});