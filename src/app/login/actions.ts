"use server";

import { buildDemoCruise } from "@/lib/demo/demo-cruise";
import { createClient } from "@/lib/supabase/server";

export type CreateDemoResult = { ok: true } | { ok: false; message: string };

const FAILURE = "Could not start the demo. Please try again.";

/**
 * Fills a demo visitor's empty account with their own copy of the made-up
 * cruise. The button signs them in first. Only for anonymous users: a real
 * account must never get demo data mixed into it.
 */
export async function createDemoCruise(): Promise<CreateDemoResult> {
  const supabase = await createClient();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user?.is_anonymous) {
    return { ok: false, message: FAILURE };
  }

  // Already filled (the action was called twice): nothing to do.
  const { count, error: countError } = await supabase
    .from("cruises")
    .select("id", { count: "exact", head: true });

  if (countError) {
    console.error("createDemoCruise: cruise count failed", { countError });
    return { ok: false, message: FAILURE };
  }
  if (count !== null && count > 0) {
    return { ok: true };
  }

  const demo = buildDemoCruise({
    // Today in UTC, as on Home, Schedule and Outputs.
    today: new Date().toISOString().slice(0, 10),
    newId: () => crypto.randomUUID(),
  });

  // Each stage points at rows from the stages before it, so stages run in
  // order. Inside a stage the tables don't depend on each other.
  const stages: { table: string; rows: object[] }[][] = [
    [
      { table: "department_names", rows: demo.departmentNames },
      { table: "scheduling_guidelines", rows: [{ guidelines: demo.guidelines }] },
      { table: "cruises", rows: [demo.cruise] },
      { table: "crew_members", rows: demo.crew },
    ],
    [
      { table: "cruise_crew", rows: demo.cruiseCrew },
      { table: "source_files", rows: demo.sources },
    ],
    [
      { table: "crew_days_off", rows: demo.daysOff },
      { table: "extracted_events", rows: demo.events },
    ],
    [{ table: "assignments", rows: demo.assignments }],
  ];

  for (const stage of stages) {
    const results = await Promise.all(
      stage.map(async ({ table, rows }) => {
        const { error } = await supabase.from(table).insert(rows);
        return { table, error };
      }),
    );

    const failed = results.filter((result) => result.error !== null);
    if (failed.length > 0) {
      // The button signs the visitor out, so a retry starts from a new, empty
      // account. The daily clean-up removes this half-filled one.
      console.error("createDemoCruise: insert failed", { failed });
      return { ok: false, message: FAILURE };
    }
  }

  return { ok: true };
}