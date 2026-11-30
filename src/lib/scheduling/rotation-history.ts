// src/lib/scheduling/rotation-history.ts

/**
 * Rotation history for the AI drafter: who did which event (by title) on
 * the previous few cruises, as one line per on-board person. Built from the
 * rotation_history_counts view (accepted assignments only).
 * Keep the range in sync with scheduling_guidelines_rotation_history_range.
 */

import { normalizeTitle } from "../extraction/event-warnings";
import { type CrewName, replaceCrewNames } from "./crew-names";

export const MIN_ROTATION_HISTORY_CRUISES = 1;
export const MAX_ROTATION_HISTORY_CRUISES = 4;
export const DEFAULT_ROTATION_HISTORY_CRUISES = 3;

/** The stored setting, or the default if it is missing or out of range. */
export function readRotationHistoryCruises(value: unknown): number {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= MIN_ROTATION_HISTORY_CRUISES &&
    value <= MAX_ROTATION_HISTORY_CRUISES
    ? value
    : DEFAULT_ROTATION_HISTORY_CRUISES;
}

/** One row of the rotation_history_counts view. */
export type RotationHistoryRow = {
  cruise_id: string;
  crew_member_id: string;
  title: string;
  times: number;
};

export type RotationHistoryInput = {
  rows: readonly RotationHistoryRow[];
  /** From pickPreviousCruises: newest first. */
  previousCruiseIds: readonly string[];
  /** The whole account roster, for names inside titles. */
  crew: readonly CrewName[];
  /** On-board people only: anyone else's history is left out. */
  crewAliases: ReadonlyMap<string, string>;
};

type TitleCount = { title: string; times: number };

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function recencyLabel(index: number): string {
  return index === 0 ? "last cruise" : `${index + 1} cruises ago`;
}

/**
 * One line per on-board person with history, sorted by alias, e.g.
 * "C03 - last cruise: Dressing room duty x2; 2 cruises ago: Deck party x1".
 * People with no history get no line.
 */
export function summarizeRotationHistory(input: RotationHistoryInput): string[] {
  const cruiseIndex = new Map(
    input.previousCruiseIds.map((id, index) => [id, index]),
  );

  // alias -> cruise index -> normalised title -> displayed title and count
  const byPerson = new Map<string, Map<number, Map<string, TitleCount>>>();

  // Sorted first so the spelling shown for merged titles is always the same.
  const rows = [...input.rows].sort((a, b) => compareText(a.title, b.title));

  for (const row of rows) {
    const alias = input.crewAliases.get(row.crew_member_id);
    const index = cruiseIndex.get(row.cruise_id);
    if (alias === undefined || index === undefined || row.times <= 0) continue;

    const title = replaceCrewNames(row.title, input.crew, input.crewAliases).trim();
    const key = normalizeTitle(title);
    if (key === "") continue;

    let cruises = byPerson.get(alias);
    if (!cruises) {
      cruises = new Map();
      byPerson.set(alias, cruises);
    }

    let titles = cruises.get(index);
    if (!titles) {
      titles = new Map();
      cruises.set(index, titles);
    }

    const existing = titles.get(key);
    if (existing) {
      existing.times += row.times;
    } else {
      titles.set(key, { title, times: row.times });
    }
  }

  return [...byPerson.keys()].sort(compareText).map((alias) => {
    const cruises = byPerson.get(alias)!;

    const parts = [...cruises.keys()]
      .sort((a, b) => a - b)
      .map((index) => {
        const titles = [...cruises.get(index)!.values()].sort(
          (a, b) => b.times - a.times || compareText(a.title, b.title),
        );
        const list = titles.map((t) => `${t.title} x${t.times}`).join(", ");
        return `${recencyLabel(index)}: ${list}`;
      });

    return `${alias} - ${parts.join("; ")}`;
  });
}