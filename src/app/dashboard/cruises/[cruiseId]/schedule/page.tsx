import { Suspense } from "react";

import { BackLink } from "@/components/links";

import { ScheduleContent } from "./schedule-content";

// A whole-cruise AI draft can take a while, and server actions run within
// the limit of the page that calls them. Check what your host allows.
export const maxDuration = 60;

type SchedulePageProps = {
  params: Promise<{ cruiseId: string }>;
};

// Awaits nothing: params goes straight to the Suspense children (cacheComponents).
export default function SchedulePage({ params }: SchedulePageProps) {
  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <Suspense fallback={null}>
        <CruiseBackLink params={params} />
      </Suspense>
      <Suspense fallback={<p className="text-muted-foreground">Loading schedule…</p>}>
        <ScheduleContent params={params} />
      </Suspense>
    </main>
  );
}

async function CruiseBackLink({ params }: SchedulePageProps) {
  const { cruiseId } = await params;
  return <BackLink href={`/dashboard/cruises/${cruiseId}`}>Back to cruise</BackLink>;
}