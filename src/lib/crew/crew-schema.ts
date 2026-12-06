import { z } from "zod";
import { CREW_GROUP_LABELS } from "./crew-labels";

// Keep in sync with crew_members_group_check in the database.
export const CREW_GROUPS = ["cast", "band", "tech"] as const;
export type CrewGroup = (typeof CREW_GROUPS)[number];

/** The label for a group from the database; anything unexpected shown as is. */
export function crewGroupLabel(group: string): string {
  return (CREW_GROUP_LABELS as Record<string, string>)[group] ?? group;
}

// Keep in sync with the crew_members_*_length checks in the database.
export const MAX_CREW_NAME_CHARS = 100;
export const MAX_CREW_ROLE_CHARS = 100;
export const MAX_CREW_CONTACT_CHARS = 200;

/** The fields of a crew member, as a form or action must send them. */
export const crewMemberSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(MAX_CREW_NAME_CHARS, `Name must be ${MAX_CREW_NAME_CHARS} characters or fewer`),
  crew_group: z.enum(CREW_GROUPS, { error: "Choose cast, band or tech" }),
  role: z
    .string()
    .trim()
    .min(1, "Role is required")
    .max(MAX_CREW_ROLE_CHARS, `Role must be ${MAX_CREW_ROLE_CHARS} characters or fewer`),
  contact: z
    .string()
    .trim()
    .max(
      MAX_CREW_CONTACT_CHARS,
      `Contact must be ${MAX_CREW_CONTACT_CHARS} characters or fewer`,
    )
    .nullable(),
});

export type CrewMemberInput = z.infer<typeof crewMemberSchema>;

// "Jade   Ferreira" and "Jade Ferreira" must be the same person: the
// database's unique index only trims the ends, so inner runs are collapsed here.
function collapseSpaces(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function blankToNull(value: string | null): string | null {
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/** Collapses inner whitespace in name and role; a blank contact becomes null. */
export function normalizeCrewMember(member: CrewMemberInput): CrewMemberInput {
  return {
    ...member,
    name: collapseSpaces(member.name),
    role: collapseSpaces(member.role),
    contact: blankToNull(member.contact),
  };
}