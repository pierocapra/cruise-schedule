import { describe, expect, it } from "vitest";

import { callLabel, emptyDayLabel, groupByCall } from "./labels";

describe("callLabel", () => {
  it("covers a normal call, the day before and no time", () => {
    expect(callLabel({ time: "09:45", dayBefore: false })).toBe("09:45");
    expect(callLabel({ time: "23:45", dayBefore: true })).toBe("23:45 (day before)");
    expect(callLabel(null)).toBe("Time to be confirmed");
  });
});

describe("emptyDayLabel", () => {
  it("puts drafts before a day off", () => {
    expect(emptyDayLabel({ draftCount: 1, dayOff: true })).toBe("To be confirmed");
    expect(emptyDayLabel({ draftCount: 0, dayOff: true })).toBe("Day off");
    expect(emptyDayLabel({ draftCount: 0 })).toBe("No calls");
  });
});

describe("groupByCall", () => {
  it("groups people by call time, in the order given", () => {
    const at = (time: string) => ({ time, dayBefore: false });
    const crew = [
      { crewMemberId: "1", name: "Jade", call: at("09:45") },
      { crewMemberId: "2", name: "Marco", call: at("10:00") },
      { crewMemberId: "3", name: "Tom", call: at("10:00") },
    ];

    expect(groupByCall(crew)).toEqual([
      { label: "09:45", names: ["Jade"] },
      { label: "10:00", names: ["Marco", "Tom"] },
    ]);
  });
});