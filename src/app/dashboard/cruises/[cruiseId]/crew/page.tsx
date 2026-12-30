import { Suspense } from "react";

import { BackLink } from "@/components/links";

import { CruiseCrewContent } from "./cruise-crew-content";

type CruiseCrewPageProps = {
  params: Promise<{ cruiseId: string }>;
};

// Awaits nothing: params goes straight to the Suspense children (cacheComponents).
export default function CruiseCrewPage({ params }: CruiseCrewPageProps) {
  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-6">
      <Suspense fallback={null}>
        <CruiseBackLink params={params} />
      </Suspense>
      <Suspense fallback={<p className="text-muted-foreground">Loading crew…</p>}>
        <CruiseCrewContent params={params} />
      </Suspense>
    </main>
  );
}

async function CruiseBackLink({ params }: CruiseCrewPageProps) {
  const { cruiseId } = await params;
  return <BackLink href={`/dashboard/cruises/${cruiseId}`}>Back to cruise</BackLink>;
}