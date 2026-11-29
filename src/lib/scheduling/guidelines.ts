// Keep in sync with scheduling_guidelines_length in the database.
export const MAX_GUIDELINES_CHARS = 5000;

export type GuidelinesCheck =
  | { ok: true; text: string }
  | { ok: false; message: string };

/**
 * Checks the guidelines text from the Settings form. Empty is allowed (no
 * guidelines yet); the limit applies to the trimmed text that gets stored.
 */
export function prepareGuidelines(value: unknown): GuidelinesCheck {
  if (typeof value !== "string") {
    return { ok: false, message: "Invalid guidelines." };
  }

  const text = value.trim();
  if (text.length > MAX_GUIDELINES_CHARS) {
    return {
      ok: false,
      message: `Guidelines must be ${MAX_GUIDELINES_CHARS} characters or fewer.`,
    };
  }

  return { ok: true, text };
}