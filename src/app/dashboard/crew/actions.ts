"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { crewMemberSchema, normalizeCrewMember } from "@/lib/crew/crew-schema";

import type { CrewMemberFormInput } from "@/lib/crew/crew-form-values";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 23505 = unique_violation: crew_members_active_name_key, i.e. another
// ACTIVE crew member in this account already has the same name.
const UNIQUE_VIOLATION = "23505";

export type CreateCrewMemberResult =
  | { ok: true; id: string }
  | { ok: false; message: string; inactiveMatchId?: string };

function duplicateNameMessage(name: string): string {
  return `There's already an active crew member called ${name}.`;
}

// ILIKE treats % and _ as wildcards and \ as the escape character.
// Escaping all three makes the pattern an exact, case-insensitive match.
function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function createCrewMember(
  input: CrewMemberFormInput,
  options: { ignoreInactiveMatch?: boolean } = {},
): Promise<CreateCrewMemberResult> {
  // 1. Validate. A server action argument is untrusted, same as any form post.
  const parsed = crewMemberSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const member = normalizeCrewMember(parsed.data);

  // 2. Authenticate, re-verifying the session because this action writes.
  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  // 3. Someone who left and came back should be reactivated, not duplicated,
  //    so their past assignments stay theirs. Unless the manager has already
  //    chosen "add as a new person", offer that instead of inserting.
  if (!options.ignoreInactiveMatch) {
    const { data: inactive, error: lookupError } = await supabase
      .from("crew_members")
      .select("id")
      .ilike("name", escapeLikePattern(member.name))
      .not("deactivated_at", "is", null)
      .limit(1)
      .maybeSingle();

    if (lookupError) {
      console.error("createCrewMember: inactive lookup failed", { lookupError });
      return { ok: false, message: "Could not save the crew member. Please try again." };
    }

    if (inactive) {
      return {
        ok: false,
        message: `${member.name} is in your inactive crew. Reactivate them, or add a new person with the same name.`,
        inactiveMatchId: inactive.id,
      };
    }
  }

  // 4. Insert. user_id defaults to auth.uid(), and RLS checks it on the way in.
  const { data, error } = await supabase
    .from("crew_members")
    .insert({
      name: member.name,
      crew_group: member.crew_group,
      role: member.role,
      contact: member.contact,
    })
    .select("id")
    .single();

  if (error?.code === UNIQUE_VIOLATION) {
    return { ok: false, message: duplicateNameMessage(member.name) };
  }

  if (error || !data) {
    console.error("createCrewMember: insert failed", { error });
    return { ok: false, message: "Could not save the crew member. Please try again." };
  }

  revalidatePath("/dashboard/crew");
  return { ok: true, id: data.id };
}

export type UpdateCrewMemberResult =
  | { ok: true }
  | { ok: false; message: string };

export async function updateCrewMember(
  crewMemberId: string,
  input: CrewMemberFormInput,
): Promise<UpdateCrewMemberResult> {
  if (typeof crewMemberId !== "string" || !UUID_PATTERN.test(crewMemberId)) {
    return { ok: false, message: "Invalid crew member id." };
  }

  // Same rules as adding a crew member.
  const parsed = crewMemberSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const member = normalizeCrewMember(parsed.data);

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  const { data: updated, error: updateError } = await supabase
    .from("crew_members")
    .update({
      name: member.name,
      crew_group: member.crew_group,
      role: member.role,
      contact: member.contact,
    })
    .eq("id", crewMemberId)
    .select("id");

  // Renaming to an active colleague's name: an expected refusal, not a failure.
  if (updateError?.code === UNIQUE_VIOLATION) {
    return { ok: false, message: duplicateNameMessage(member.name) };
  }

  if (updateError) {
    console.error("updateCrewMember: update failed", { crewMemberId, updateError });

    // 23514 = check_violation: the database's own rules rejected the values.
    if (updateError.code === "23514") {
      return {
        ok: false,
        message: "The database rejected these values. Check the group and text lengths.",
      };
    }

    return { ok: false, message: "Could not save the crew member. Please try again." };
  }

  if (!updated || updated.length === 0) {
    // RLS hides rows silently: an update that matches nothing is not an error.
    return { ok: false, message: "That crew member could not be found." };
  }

  revalidatePath("/dashboard/crew");
  return { ok: true };
}

export type SetCrewMemberActiveResult =
  | { ok: true }
  | { ok: false; message: string };

async function setCrewMemberActive(
  crewMemberId: string,
  active: boolean,
): Promise<SetCrewMemberActiveResult> {
  if (typeof crewMemberId !== "string" || !UUID_PATTERN.test(crewMemberId)) {
    return { ok: false, message: "Invalid crew member id." };
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  let query = supabase
    .from("crew_members")
    .update({ deactivated_at: active ? null : new Date().toISOString() })
    .eq("id", crewMemberId);

  // Only touch rows not already in the target state, so deactivating twice
  // keeps the original date. Matching nothing means the end state already
  // holds (or the row isn't visible), which is success, as with archiving.
  query = active
    ? query.not("deactivated_at", "is", null)
    : query.is("deactivated_at", null);

  const { error } = await query;

  // Reactivating while a new active person has the same name.
  if (error?.code === UNIQUE_VIOLATION) {
    return {
      ok: false,
      message:
        "Another active crew member has the same name. Rename or deactivate them first.",
    };
  }

  if (error) {
    console.error("setCrewMemberActive: update failed", {
      crewMemberId,
      active,
      error,
    });
    return {
      ok: false,
      message: active
        ? "Could not reactivate this crew member. Please try again."
        : "Could not deactivate this crew member. Please try again.",
    };
  }

  revalidatePath("/dashboard/crew");
  return { ok: true };
}

export async function deactivateCrewMember(
  crewMemberId: string,
): Promise<SetCrewMemberActiveResult> {
  return setCrewMemberActive(crewMemberId, false);
}

export async function reactivateCrewMember(
  crewMemberId: string,
): Promise<SetCrewMemberActiveResult> {
  return setCrewMemberActive(crewMemberId, true);
}