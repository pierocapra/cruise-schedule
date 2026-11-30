import { buildAliases } from "./aliases";

/**
 * Name -> ID replacement for text sent to the AI (decision 8). The AI sees
 * short aliases ([C01], [C02], ...) instead of crew names. The managers are
 * told to write full names exactly as on the Crew screen; anything else
 * (first names, nicknames, typos) is left unchanged.
 */

export const NOT_ON_CRUISE_TOKEN = "[not on this cruise]";

export type CrewName = { id: string; name: string };

/**
 * Gives each on-board crew member a short alias. IDs are sorted so the same
 * roster always gets the same aliases (stable tests, stable prompts).
 */
export function buildCrewAliases(
  onBoardIds: readonly string[],
): Map<string, string> {
  return buildAliases([...onBoardIds].sort(), "C");
}

function normalizeName(name: string): string {
  return name.normalize("NFC").trim().split(/\s+/u).join(" ");
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

type NameEntry = { name: string; replacement: string };

/**
 * Replaces every crew member's full name in the text: on-board people get
 * their alias, everyone else (off this cruise or deactivated) gets
 * NOT_ON_CRUISE_TOKEN. Pass the whole account roster, not just this cruise.
 */
export function replaceCrewNames(
  text: string,
  crew: readonly CrewName[],
  aliases: ReadonlyMap<string, string>,
): string {
  // One entry per name (ignoring case). If a deactivated person shares a
  // name with someone on board, the on-board person wins.
  const byKey = new Map<string, NameEntry>();
  for (const person of crew) {
    const name = normalizeName(person.name);
    if (name === "") continue;

    const alias = aliases.get(person.id);
    const replacement = alias ? `[${alias}]` : NOT_ON_CRUISE_TOKEN;
    const key = name.toLowerCase();
    const existing = byKey.get(key);

    if (!existing || (alias && existing.replacement === NOT_ON_CRUISE_TOKEN)) {
      byKey.set(key, { name, replacement });
    }
  }

  // An empty alternation would match the empty string everywhere.
  if (byKey.size === 0) return text;

  // Longest first, so "Ana Lopez Garcia" is tried before "Ana Lopez".
  const entries = [...byKey.values()].sort(
    (a, b) => b.name.length - a.name.length,
  );

  const alternatives = entries
    .map(
      (entry) => `(${entry.name.split(" ").map(escapeRegExp).join("\\s+")})`,
    )
    .join("|");

  // Unicode-aware word boundaries: \b would treat "é" as a non-letter.
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${alternatives})(?![\\p{L}\\p{N}])`,
    "giu",
  );

  return text.normalize("NFC").replace(pattern, (...args: unknown[]) => {
    const groups = args.slice(1, entries.length + 1);
    const index = groups.findIndex((group) => group !== undefined);
    return entries[index].replacement;
  });
}