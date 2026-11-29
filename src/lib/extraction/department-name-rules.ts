// Keep in sync with department_names_name_length in the database.
export const MAX_DEPARTMENT_NAME_CHARS = 100;

// Application-level only: the database doesn't count names per account.
export const MAX_DEPARTMENT_NAMES = 10;

/** Trims and collapses inner whitespace, so "Production   Theatre" is one name. */
export function normalizeDepartmentName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export type DepartmentNameCheck =
  | { ok: true; name: string }
  | { ok: false; message: string };

/**
 * Checks a name typed into the Settings form against the account's current
 * list. Returns the normalised name to store.
 */
export function prepareDepartmentName(
  value: unknown,
  existing: readonly string[],
): DepartmentNameCheck {
  if (typeof value !== "string") {
    return { ok: false, message: "Enter a department name." };
  }

  const name = normalizeDepartmentName(value);
  if (name === "") {
    return { ok: false, message: "Enter a department name." };
  }

  if (name.length > MAX_DEPARTMENT_NAME_CHARS) {
    return {
      ok: false,
      message: `Department names must be ${MAX_DEPARTMENT_NAME_CHARS} characters or fewer.`,
    };
  }

  // Same comparison as the database's unique index: case and spacing ignored.
  const lower = name.toLowerCase();
  if (existing.some((other) => normalizeDepartmentName(other).toLowerCase() === lower)) {
    return { ok: false, message: "That name is already on your list." };
  }

  if (existing.length >= MAX_DEPARTMENT_NAMES) {
    return {
      ok: false,
      message: `You can have up to ${MAX_DEPARTMENT_NAMES} department names. Remove one first.`,
    };
  }

  return { ok: true, name };
}