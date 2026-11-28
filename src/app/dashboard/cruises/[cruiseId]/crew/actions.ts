"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";

import { checkDayOff } from "@/lib/crew/day-off";
import { isRealIsoDate } from "@/lib/dates";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 23505 = unique_violation (already on board); 23503 = foreign_key_violation
// (the cruise or crew member doesn't exist for this account).
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

type SupabaseClient = Awaited<ReturnType<typeof requireUser>>["supabase"];

type AddMembersResult =
  | { ok: true; added: number }
  | { ok: false; message: string };

// Adds people to a cruise, skipping anyone already on it. With
// ignoreDuplicates this is INSERT ... ON CONFLICT DO NOTHING, and the returned
// rows are only the ones actually inserted, so their count is "added".
// A cruise that isn't this account's fails its composite FK (23503).
async function addMembersToCruise(
  supabase: SupabaseClient,
  cruiseId: string,
  crewMemberIds: string[],
  logLabel: string,
): Promise<AddMembersResult> {
  if (crewMemberIds.length === 0) {
    return { ok: true, added: 0 };
  }

  const { data: inserted, error } = await supabase
    .from("cruise_crew")
    .upsert(
      crewMemberIds.map((crewMemberId) => ({
        cruise_id: cruiseId,
        crew_member_id: crewMemberId,
      })),
      { onConflict: "cruise_id,crew_member_id", ignoreDuplicates: true },
    )
    .select("crew_member_id");

  if (error?.code === FOREIGN_KEY_VIOLATION) {
    return { ok: false, message: "That cruise could not be found." };
  }

  if (error) {
    console.error(`${logLabel}: insert failed`, { cruiseId, error });
    return { ok: false, message: "Could not update the crew. Please try again." };
  }

  return { ok: true, added: inserted?.length ?? 0 };
}

export type SetOnBoardResult =
  | { ok: true }
  | { ok: false; message: string };

/** Adds or removes one person from a cruise's crew. Idempotent both ways. */
export async function setOnBoard(
  cruiseId: string,
  crewMemberId: string,
  onBoard: boolean,
): Promise<SetOnBoardResult> {
  if (!isUuid(cruiseId) || !isUuid(crewMemberId) || typeof onBoard !== "boolean") {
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

    if (!onBoard) {
    // Option C: this person's assignments on THIS cruise. Assignments reach
    // the cruise through event -> source file, so the filter joins through
    // both FKs (!inner drops assignments on other cruises).
    const { data: assignments, error: assignmentsError } = await supabase
      .from("assignments")
      .select("id, status, extracted_events!inner(source_files!inner(cruise_id))")
      .eq("crew_member_id", crewMemberId)
      .eq("extracted_events.source_files.cruise_id", cruiseId);

    if (assignmentsError) {
      console.error("setOnBoard: assignment lookup failed", {
        cruiseId,
        crewMemberId,
        assignmentsError,
      });
      return { ok: false, message: "Could not update the crew. Please try again." };
    }

    const rows = assignments ?? [];
    const acceptedCount = rows.filter((row) => row.status === "accepted").length;

    // Accepted work is never removed by unticking.
    if (acceptedCount > 0) {
      const what =
        acceptedCount === 1
          ? "1 accepted assignment"
          : `${acceptedCount} accepted assignments`;
      return {
        ok: false,
        message: `This person has ${what} on this cruise. Remove them before taking this person off the cruise.`,
      };
    }

    // Drafts go: they are cheap to redo. The status filter again means a
    // draft accepted since the read above is left alone.
    const draftIds = rows.map((row) => row.id);
    if (draftIds.length > 0) {
      const { error: draftDeleteError } = await supabase
        .from("assignments")
        .delete()
        .in("id", draftIds)
        .eq("status", "draft");

      if (draftDeleteError) {
        console.error("setOnBoard: draft delete failed", {
          cruiseId,
          crewMemberId,
          draftDeleteError,
        });
        return { ok: false, message: "Could not update the crew. Please try again." };
      }
    }

    // Deleting a row that isn't there is not an error: the end state holds.
    // Their days off go with it (crew_days_off cascades from cruise_crew).
    const { error } = await supabase
      .from("cruise_crew")
      .delete()
      .eq("cruise_id", cruiseId)
      .eq("crew_member_id", crewMemberId);

    if (error) {
      console.error("setOnBoard: delete failed", { cruiseId, crewMemberId, error });
      return { ok: false, message: "Could not update the crew. Please try again." };
    }

    revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
    return { ok: true };
  }

  // Only active crew can be added (the database can't check this one).
  // RLS hides other accounts' rows, so "not found" covers them too.
  const { data: member, error: memberError } = await supabase
    .from("crew_members")
    .select("deactivated_at")
    .eq("id", crewMemberId)
    .maybeSingle();

  if (memberError) {
    console.error("setOnBoard: crew lookup failed", { crewMemberId, memberError });
    return { ok: false, message: "Could not update the crew. Please try again." };
  }

  if (!member) {
    return { ok: false, message: "That crew member could not be found." };
  }

  if (member.deactivated_at !== null) {
    return {
      ok: false,
      message: "Only active crew can be added. Reactivate them on the Crew page first.",
    };
  }

  // user_id defaults to auth.uid(); RLS and both composite FKs check it.
  const { error: insertError } = await supabase
    .from("cruise_crew")
    .insert({ cruise_id: cruiseId, crew_member_id: crewMemberId });

  if (insertError && insertError.code !== UNIQUE_VIOLATION) {
    if (insertError.code === FOREIGN_KEY_VIOLATION) {
      return { ok: false, message: "That cruise could not be found." };
    }

    console.error("setOnBoard: insert failed", { cruiseId, crewMemberId, insertError });
    return { ok: false, message: "Could not update the crew. Please try again." };
  }

  revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
  return { ok: true };
}

/**
 * Adds everyone from the previous cruise's crew who is still active and
 * not already on this one. Never removes anyone.
 */
export type CopyCrewResult =
  | {
      ok: true;
      added: number;
      skippedInactive: number;
      from: { ship: string | null; start_date: string; end_date: string };
    }
  | { ok: false; message: string };

/**
 * Adds everyone from the source cruise's crew who is still active and not
 * already on this cruise. Never removes anyone.
 */
export async function copyCrewFromCruise(
  cruiseId: string,
  sourceCruiseId: string,
): Promise<CopyCrewResult> {
  if (!isUuid(cruiseId) || !isUuid(sourceCruiseId)) {
    return { ok: false, message: "Invalid cruise id." };
  }

  if (cruiseId === sourceCruiseId) {
    return { ok: false, message: "Choose a different cruise to copy from." };
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  // 1. The source cruise: needed for the result message, and to confirm it
  //    belongs to this account (RLS hides it otherwise).
  const { data: source, error: sourceError } = await supabase
    .from("cruises")
    .select("ship, start_date, end_date")
    .eq("id", sourceCruiseId)
    .maybeSingle();

  if (sourceError) {
    console.error("copyCrewFromCruise: source lookup failed", { sourceCruiseId, sourceError });
    return { ok: false, message: "Could not copy the crew. Please try again." };
  }

  if (!source) {
    return { ok: false, message: "The cruise to copy from could not be found." };
  }

  // 2. Who was on board there, and which of them are still active.
  const { data: sourceCrew, error: sourceCrewError } = await supabase
    .from("cruise_crew")
    .select("crew_member_id")
    .eq("cruise_id", sourceCruiseId);

  if (sourceCrewError) {
    console.error("copyCrewFromCruise: source crew lookup failed", {
      sourceCruiseId,
      sourceCrewError,
    });
    return { ok: false, message: "Could not copy the crew. Please try again." };
  }

  const sourceIds = (sourceCrew ?? []).map((row) => row.crew_member_id);
  if (sourceIds.length === 0) {
    return { ok: false, message: "That cruise has no crew on board to copy." };
  }

  const { data: activeMembers, error: activeError } = await supabase
    .from("crew_members")
    .select("id")
    .in("id", sourceIds)
    .is("deactivated_at", null);

  if (activeError) {
    console.error("copyCrewFromCruise: active lookup failed", { activeError });
    return { ok: false, message: "Could not copy the crew. Please try again." };
  }

  const activeIds = (activeMembers ?? []).map((member) => member.id);
  const skippedInactive = sourceIds.length - activeIds.length;

    // 3. Insert, skipping anyone already on this cruise.
  const insertResult = await addMembersToCruise(
    supabase,
    cruiseId,
    activeIds,
    "copyCrewFromCruise",
  );
  if (!insertResult.ok) {
    return insertResult;
  }

  revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
  return { ok: true, added: insertResult.added, skippedInactive, from: source };

}

export type AddAllCrewResult =
  | { ok: true; added: number }
  | { ok: false; message: string };

/** Puts every active crew member on this cruise. Never removes anyone. */
export async function addAllActiveCrew(cruiseId: string): Promise<AddAllCrewResult> {
  if (!isUuid(cruiseId)) {
    return { ok: false, message: "Invalid cruise id." };
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  const { data: activeMembers, error: activeError } = await supabase
    .from("crew_members")
    .select("id")
    .is("deactivated_at", null);

  if (activeError) {
    console.error("addAllActiveCrew: active lookup failed", { activeError });
    return { ok: false, message: "Could not update the crew. Please try again." };
  }

  const activeIds = (activeMembers ?? []).map((member) => member.id);
  if (activeIds.length === 0) {
    return {
      ok: false,
      message: "There is no active crew to add. Add people on the Crew page first.",
    };
  }

  const insertResult = await addMembersToCruise(
    supabase,
    cruiseId,
    activeIds,
    "addAllActiveCrew",
  );
  if (!insertResult.ok) {
    return insertResult;
  }

  revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
  return { ok: true, added: insertResult.added };
}

export type DayOffResult =
  | { ok: true }
  | { ok: false; message: string };

/**
 * Marks a full day off for one person on this cruise. The day must fall
 * within the cruise dates, and the person must be on board (the composite
 * FK to cruise_crew enforces that). Adding an existing day off is a no-op.
 */
export async function addDayOff(
  cruiseId: string,
  crewMemberId: string,
  day: string,
): Promise<DayOffResult> {
  if (!isUuid(cruiseId) || !isUuid(crewMemberId)) {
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

  // The cruise's dates: the one rule the database doesn't check.
  // RLS hides other accounts' cruises, so "not found" covers them too.
  const { data: cruise, error: cruiseError } = await supabase
    .from("cruises")
    .select("start_date, end_date")
    .eq("id", cruiseId)
    .maybeSingle();

  if (cruiseError) {
    console.error("addDayOff: cruise lookup failed", { cruiseId, cruiseError });
    return { ok: false, message: "Could not save the day off. Please try again." };
  }

  if (!cruise) {
    return { ok: false, message: "That cruise could not be found." };
  }

  const check = checkDayOff(day, cruise);
  if (!check.ok) {
    return check;
  }

  // user_id defaults to auth.uid(); RLS and the composite FK check it.
  const { error: insertError } = await supabase
    .from("crew_days_off")
    .insert({ cruise_id: cruiseId, crew_member_id: crewMemberId, day: check.day });

  if (insertError && insertError.code !== UNIQUE_VIOLATION) {
    if (insertError.code === FOREIGN_KEY_VIOLATION) {
      return {
        ok: false,
        message: "Only crew on board this cruise can have days off.",
      };
    }

    console.error("addDayOff: insert failed", {
      cruiseId,
      crewMemberId,
      day: check.day,
      insertError,
    });
    return { ok: false, message: "Could not save the day off. Please try again." };
  }

  revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
  return { ok: true };
}

/** Removes one day off. Removing a day that isn't there is not an error. */
export async function removeDayOff(
  cruiseId: string,
  crewMemberId: string,
  day: string,
): Promise<DayOffResult> {
  if (
    !isUuid(cruiseId) ||
    !isUuid(crewMemberId) ||
    typeof day !== "string" ||
    !isRealIsoDate(day)
  ) {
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

  const { error } = await supabase
    .from("crew_days_off")
    .delete()
    .eq("cruise_id", cruiseId)
    .eq("crew_member_id", crewMemberId)
    .eq("day", day);

  if (error) {
    console.error("removeDayOff: delete failed", { cruiseId, crewMemberId, day, error });
    return { ok: false, message: "Could not remove the day off. Please try again." };
  }

  revalidatePath(`/dashboard/cruises/${cruiseId}`, "layout");
  return { ok: true };
}