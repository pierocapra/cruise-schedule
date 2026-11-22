import { describe, expect, it } from "vitest";

import { pickPreviousCruise } from "./previous-cruise";

const current = { id: "now", start_date: "2026-12-15", end_date: "2026-12-22" };

describe("pickPreviousCruise", () => {
  it("returns null when there is no other cruise", () => {
    expect(pickPreviousCruise([current], current)).toBeNull();
  });

  it("picks the cruise that ended most recently", () => {
    const older = { id: "older", start_date: "2026-11-01", end_date: "2026-11-08" };
    const recent = { id: "recent", start_date: "2026-12-01", end_date: "2026-12-08" };
    expect(pickPreviousCruise([older, recent, current], current)?.id).toBe("recent");
  });

  it("includes a back-to-back cruise ending on the start day", () => {
    const backToBack = { id: "b2b", start_date: "2026-12-08", end_date: "2026-12-15" };
    expect(pickPreviousCruise([backToBack, current], current)?.id).toBe("b2b");
  });

  it("ignores cruises that end after this one starts", () => {
    const overlapping = { id: "overlap", start_date: "2026-12-10", end_date: "2026-12-16" };
    const later = { id: "later", start_date: "2026-12-22", end_date: "2026-12-29" };
    expect(pickPreviousCruise([overlapping, later, current], current)).toBeNull();
  });

  it("breaks a tie on end date with the later start", () => {
    const long = { id: "long", start_date: "2026-11-01", end_date: "2026-12-08" };
    const short = { id: "short", start_date: "2026-12-01", end_date: "2026-12-08" };
    expect(pickPreviousCruise([long, short, current], current)?.id).toBe("short");
  });
});