import { requireUser } from "@/lib/auth";
import { pickHomeCruise } from "@/lib/home/home-summary";

import { loadSchedule } from "../cruises/[cruiseId]/schedule/load-schedule";
import { HomeCruise } from "./home-cruise";
import { HomeWelcome } from "./home-welcome";
import { HowItWorksToggle } from "./how-it-works";
import { isSetupDone, SetupChecklist, type SetupProgress } from "./setup-checklist";

const LOAD_ERROR = "Could not load your home page. Please refresh.";

export async function HomeContent() {
  // Guards the page: redirects to /login when signed out. The layout's user
  // menu does the same, but a layout does not re-run on client navigation,
  // so every page keeps its own guard.
  const { supabase } = await requireUser();

  // head: true returns only the count, no rows.
  const [cruisesResult, departmentsResult, crewResult] = await Promise.all([
    supabase.from("cruises").select("id, start_date, end_date, archived_at"),
    supabase.from("department_names").select("id", { count: "exact", head: true }),
    supabase
      .from("crew_members")
      .select("id", { count: "exact", head: true })
      .is("deactivated_at", null),
  ]);

  const error = cruisesResult.error ?? departmentsResult.error ?? crewResult.error;
  if (error) {
    console.error("HomeContent: load failed", { error });
    return <p className="text-destructive">{LOAD_ERROR}</p>;
  }

  const cruises = cruisesResult.data ?? [];
  const setup: SetupProgress = {
    hasDepartmentNames: (departmentsResult.count ?? 0) > 0,
    hasCrew: (crewResult.count ?? 0) > 0,
    // Archived ones count: this step is about having done it once.
    hasCruise: cruises.length > 0,
  };

  // Today in UTC, as on Schedule and Outputs.
  const today = new Date().toISOString().slice(0, 10);
  // Archived cruises are hidden from the main list, so Home skips them too.
  const cruise = pickHomeCruise(
    cruises.filter((c) => c.archived_at === null),
    today,
  );

  if (!cruise) {
    return <HomeWelcome setup={setup} />;
  }

  const result = await loadSchedule(supabase, cruise.id);

  if (result.status !== "ok") {
    console.error("HomeContent: schedule load failed", { cruiseId: cruise.id, result });
    return <p className="text-destructive">{LOAD_ERROR}</p>;
  }

  return (
    <div className="space-y-6">
      {/* First, because extracting needs department names. */}
      {!isSetupDone(setup) && <SetupChecklist setup={setup} />}
      <HomeCruise data={result.data} today={today} />
      <HowItWorksToggle />
    </div>
  );
}