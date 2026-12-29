/**
 * "João Muñez" → "joao-munez". Download names travel in an HTTP header,
 * which only takes plain letters, so accents and symbols are removed.
 */
export function fileNamePart(text: string): string {
  const plain = text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  // A name with no Latin letters at all would leave nothing.
  return plain || "crew";
}