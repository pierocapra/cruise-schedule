export const AI_NOT_AVAILABLE =
  "The AI isn't switched on for your account yet. You can still add events by hand and choose the crew yourself.";

/**
 * True when this email may use live AI. `allowed` is a comma-separated list.
 * Empty or missing means nobody: forgetting the setting must never open the
 * AI quota to everyone.
 */
export function isAiAllowed(
  email: string | null | undefined,
  allowed: string | undefined = process.env.AI_ALLOWED_EMAILS,
): boolean {
  const wanted = email?.trim().toLowerCase();
  if (!wanted) return false;

  return (allowed ?? "").split(",").some((entry) => entry.trim().toLowerCase() === wanted);
}