import { Suspense } from "react";

import { CruiseCrewContent } from "./cruise-crew-content";

type CruiseCrewPageProps = {
  params: Promise<{ cruiseId: string }>;
};

// Awaits nothing: params goes straight to the Suspense children (cacheComponents).
export default function CruiseCrewPage({ params }: CruiseCrewPageProps) {
  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-6">
      <Suspense fallback={<p className="text-muted-foreground">Loading crew…</p>}>
        <CruiseCrewContent params={params} />
      </Suspense>
    </main>
  );
}