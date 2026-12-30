import { Suspense } from "react";

import { BackLink } from "@/components/links";

import { ScheduleContent } from "./schedule-content";

// A whole-cruise AI draft can take a while, and server actions run within
// the limit of the page that calls them. Check what your host allows.
export const maxDuration = 60;

type SchedulePageProps = {
  params: Promise<{ cruiseId: string }>;
  searchParams: Promise<{ week?: string | string[] }>;
};

// Awaits nothing: params goes straight to the Suspense children (cacheComponents).
export default function SchedulePage({ params, searchParams }: SchedulePageProps) {
  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-6">
      <Suspense fallback={null}>
        <CruiseBackLink params={params} searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<p className="text-muted-foreground">Loading schedule…</p>}>
        <ScheduleContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function CruiseBackLink({ params, searchParams }: SchedulePageProps) {
  const { cruiseId } = await params;
  return <BackLink href={`/dashboard/cruises/${cruiseId}`}>Back to cruise</BackLink>;
}