"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { prepareGuidelines } from "@/lib/scheduling/guidelines";

import { prepareDepartmentName } from "@/lib/extraction/department-name-rules";
import { prepareExtractionGuidance } from "@/lib/extraction/extraction-guidance";

import {
  MAX_ROTATION_HISTORY_CRUISES,
  MIN_ROTATION_HISTORY_CRUISES,
} from "@/lib/scheduling/rotation-history";

export type SaveGuidelinesResult =
  | { ok: true }
  | { ok: false; message: string };

/** Saves the account's scheduling guidelines, creating the row the first time. */
export async function saveSchedulingGuidelines(
  text: string,
): Promise<SaveGuidelinesResult> {
  const prepared = prepareGuidelines(text);
  if (!prepared.ok) {
    return prepared;
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  // One row per account: user_id is the primary key, so this inserts the
  // first time and updates after that. RLS checks user_id either way.
  const { error: saveError } = await supabase.from("scheduling_guidelines").upsert(
    {
      user_id: userData.user.id,
      guidelines: prepared.text,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (saveError) {
    console.error("saveSchedulingGuidelines: upsert failed", { saveError });

    // 23514 = check_violation: the database's own length rule.
    if (saveError.code === "23514") {
      return { ok: false, message: "These guidelines are too long to save." };
    }

    return { ok: false, message: "Could not save the guidelines. Please try again." };
  }

  revalidatePath("/dashboard/settings");
  return { ok: true };
}

/**
 * Saves how many previous cruises the AI looks back over for rotation.
 * Upserts only this column: the guidelines and their "Last saved" time are
 * untouched (on the first save the guidelines start as '').
 */
export async function saveRotationHistoryCruises(
  value: number,
): Promise<SaveGuidelinesResult> {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < MIN_ROTATION_HISTORY_CRUISES ||
    value > MAX_ROTATION_HISTORY_CRUISES
  ) {
    return {
      ok: false,
      message: `Choose between ${MIN_ROTATION_HISTORY_CRUISES} and ${MAX_ROTATION_HISTORY_CRUISES} cruises.`,
    };
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, message: "Your session has expired. Please sign in again." };
  }

  const { error: saveError } = await supabase
    .from("scheduling_guidelines")
    .upsert(
      { user_id: userData.user.id, rotation_history_cruises: value },
      { onConflict: "user_id" },
    );

  if (saveError) {
    console.error("saveRotationHistoryCruises: upsert failed", { saveError });
    return { ok: false, message: "Could not save this setting. Please try again." };
  }

  revalidatePath("/dashboard/settings");
  return { ok: true };
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Department names affect the Sources pages too (the Extract button needs at
// least one), so refresh everything under the dashboard.
function revalidateDepartmentNames() {
  revalidatePath("/dashboard", "layout");
}

export type DepartmentNameResult =
  | { ok: true }
  | { ok: false; message: string };

/** Adds one department name to this account's list (max 10, no duplicates). */
export async function addDepartmentName(name: string): Promise<DepartmentNameResult> {
  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  // The current list: needed for the duplicate check and the cap of 10.
  const { data: existing, error: loadError } = await supabase
    .from("department_names")
    .select("name");

  if (loadError) {
    console.error("addDepartmentName: load failed", { loadError });
    return { ok: false, message: "Could not add the name. Please try again." };
  }

  const prepared = prepareDepartmentName(
    name,
    (existing ?? []).map((row) => row.name),
  );
  if (!prepared.ok) {
    return prepared;
  }

  const { error: insertError } = await supabase
    .from("department_names")
    .insert({ name: prepared.name });

  // 23505 = unique_violation: added in another tab since the load above.
  if (insertError?.code === "23505") {
    return { ok: false, message: "That name is already on your list." };
  }

  if (insertError) {
    console.error("addDepartmentName: insert failed", { insertError });
    return { ok: false, message: "Could not add the name. Please try again." };
  }

  revalidateDepartmentNames();
  return { ok: true };
}

/** Removes one department name. Removing one that isn't there is not an error. */
export async function removeDepartmentName(id: string): Promise<DepartmentNameResult> {
  if (typeof id !== "string" || !UUID_PATTERN.test(id)) {
    return { ok: false, message: "Invalid request." };
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  const { error } = await supabase.from("department_names").delete().eq("id", id);

  if (error) {
    console.error("removeDepartmentName: delete failed", { id, error });
    return { ok: false, message: "Could not remove the name. Please try again." };
  }

  revalidateDepartmentNames();
  return { ok: true };
}

/** Saves the account's extraction guidelines, creating the row the first time. */
export async function saveExtractionGuidelines(text: string): Promise<SaveGuidelinesResult> {
  const prepared = prepareExtractionGuidance(text);
  if (!prepared.ok) {
    return prepared;
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, message: "Your session has expired. Please sign in again." };
  }

  const { error: saveError } = await supabase.from("extraction_guidelines").upsert(
    {
      user_id: userData.user.id,
      guidelines: prepared.text,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (saveError) {
    console.error("saveExtractionGuidelines: upsert failed", { saveError });
    return { ok: false, message: "Could not save the guidelines. Please try again." };
  }

  revalidatePath("/dashboard/settings");
  return { ok: true };
}