import { notFound } from "next/navigation";

import { requireUser } from "@/lib/auth";

import { DraftButton } from "./draft-button";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatDate(isoDate: string): string {
  return dateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

type ScheduleContentProps = {
  params: Promise<{ cruiseId: string }>;
};

export async function ScheduleContent({ params }: ScheduleContentProps) {
  const { cruiseId } = await params;
  const { supabase } = await requireUser();

  // Assignments reach the cruise through event -> source file (as in setOnBoard).
  const countAssignments = (status: "draft" | "accepted") =>
    supabase
      .from("assignments")
      .select("id, extracted_events!inner(source_files!inner(cruise_id))", {
        count: "exact",
        head: true,
      })
      .eq("status", status)
      .eq("extracted_events.source_files.cruise_id", cruiseId);

  const [cruiseResult, draftResult, acceptedResult] = await Promise.all([
    supabase
      .from("cruises")
      .select("id, ship, start_date, end_date")
      .eq("id", cruiseId)
      .maybeSingle(),
    countAssignments("draft"),
    countAssignments("accepted"),
  ]);

  const loadError = cruiseResult.error ?? draftResult.error ?? acceptedResult.error;
  if (loadError) {
    return (
      <p className="text-destructive">Could not load the schedule: {loadError.message}</p>
    );
  }

  const cruise = cruiseResult.data;
  if (!cruise) {
    notFound();
  }

  const draftCount = draftResult.count ?? 0;
  const acceptedCount = acceptedResult.count ?? 0;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Schedule</h1>
        <p className="text-sm text-muted-foreground">
          {cruise.ship ?? "No ship set"} · {formatDate(cruise.start_date)} –{" "}
          {formatDate(cruise.end_date)}
        </p>
        <p className="text-sm">
          {draftCount} draft · {acceptedCount} accepted assignments
        </p>
      </div>

      <div className="space-y-2">
        <p className="max-w-prose text-sm text-muted-foreground">
          The AI suggests who works each event, using your scheduling guidelines,
          this cruise&apos;s notes and who did which duties on recent cruises.
          Everything it suggests stays a draft until you accept it, and accepted
          work is never changed by a new draft.
        </p>
        <DraftButton cruiseId={cruise.id} hasDrafts={draftCount > 0} />
      </div>
    </div>
  );
}