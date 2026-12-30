import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

import { requireUser } from "@/lib/auth";

import { ArchiveToggleButton } from "../archive-toggle-button";
import { CruiseDetails } from "./cruise-details";
import { CalendarDays, Check, Download, FileText, Users } from "lucide-react";

import { BackLink } from "@/components/links";

import { HubCard } from "./hub-card";

type CruiseHubPageProps = {
  params: Promise<{ cruiseId: string }>;
};

async function CruiseHubContent({ params }: CruiseHubPageProps) {
  const { cruiseId } = await params;
  const { supabase } = await requireUser();

  const { data: cruise, error } = await supabase
    .from("cruises")
    .select("id, ship, start_date, end_date, itinerary_notes, archived_at")
    .eq("id", cruiseId)
    .maybeSingle();

  if (error) {
    return <p className="text-destructive">Could not load this cruise: {error.message}</p>;
  }

  if (!cruise) {
    notFound();
  }

    // head: true returns only the count, no rows. A failed count just hides
  // the number; it isn't worth an error on the hub.
  const { count: crewCount } = await supabase
    .from("cruise_crew")
    .select("crew_member_id", { count: "exact", head: true })
    .eq("cruise_id", cruise.id);

  const isArchived = cruise.archived_at !== null;

  return (
    <div className="space-y-4">
      {isArchived && (
        <div className="flex items-center justify-between gap-4 rounded-md border bg-muted/50 p-3">
          <p className="text-sm">
            This cruise is archived. It is hidden from your main list, but
            everything in it is kept.
          </p>
          <ArchiveToggleButton cruiseId={cruise.id} archived />
        </div>
      )}

      <CruiseDetails
        cruise={cruise}
        actions={
          isArchived ? null : (
            <ArchiveToggleButton cruiseId={cruise.id} archived={false} />
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <HubCard
          title="Sources"
          description="Upload or paste the entertainment schedule"
          icon={FileText}
          tone="primary"
          href={`/dashboard/cruises/${cruise.id}/files`}
        />
        <HubCard
          title="Review"
          description="Check and approve the extracted events"
          icon={Check}
          tone="warning"
          href={`/dashboard/cruises/${cruise.id}/review`}
        />
        <HubCard
          title="Crew on board"
          description={crewCount !== null ? `${crewCount} on board` : "Who is on this cruise"}
          icon={Users}
          tone="primary"
          href={`/dashboard/cruises/${cruise.id}/crew`}
        />
        <HubCard
          title="Schedule"
          description="Draft and accept crew calls"
          icon={CalendarDays}
          tone="primary"
          href={`/dashboard/cruises/${cruise.id}/schedule`}
        />
      <HubCard
        title="Outputs"
        description="Send schedules to your crew"
        icon={Download}
        tone="success"
        href={`/dashboard/cruises/${cruise.id}/outputs`}
      />
      </div>

    </div>
  );
}

export default function CruiseHubPage({ params }: CruiseHubPageProps) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <BackLink href="/dashboard/cruises">All cruises</BackLink>
      <Suspense fallback={<p>Loading cruise…</p>}>
        <CruiseHubContent params={params} />
      </Suspense>
    </main>
  );
}