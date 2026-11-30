// src/lib/scheduling/aliases.ts

/**
 * Short aliases for text sent to the AI (C01 for crew, E001 for events).
 * The AI only ever sees aliases; the server maps its answer back to UUIDs
 * with invertAliases. Aliases are built per request and never stored.
 */

/**
 * Numbers the ids in the order given: the first gets prefix + 1, padded to
 * at least minWidth digits (and wider if the count needs it, e.g. C100).
 * Duplicate ids keep their first position. Callers decide the order: crew
 * is sorted by id, events are listed by date and time.
 */
export function buildAliases(
  ids: readonly string[],
  prefix: string,
  minWidth = 2,
): Map<string, string> {
  const unique = [...new Set(ids)];
  const width = Math.max(minWidth, String(unique.length).length);
  return new Map(
    unique.map((id, i) => [id, `${prefix}${String(i + 1).padStart(width, "0")}`]),
  );
}

/** alias -> id, for mapping the AI's answer back to real rows. */
export function invertAliases(
  aliases: ReadonlyMap<string, string>,
): Map<string, string> {
  return new Map([...aliases].map(([id, alias]) => [alias, id]));
}