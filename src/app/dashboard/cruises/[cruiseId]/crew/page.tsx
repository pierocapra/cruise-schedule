import Link from "next/link";
import { Suspense } from "react";

import { CruiseCrewContent } from "./cruise-crew-content";

type CruiseCrewPageProps = {
  params: Promise<{ cruiseId: string }>;
};

// Awaits nothing: params goes straight to the Suspense child (cacheComponents).
export default function CruiseCrewPage({ params }: CruiseCrewPageProps) {
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6">
      <Suspense fallback={<p>Loading crew…</p>}>
        <BackLink params={params} />
      </Suspense>
      <Suspense fallback={<p>Loading crew…</p>}>
        <CruiseCrewContent params={params} />
      </Suspense>
    </main>
  );
}

async function BackLink({ params }: CruiseCrewPageProps) {
  const { cruiseId } = await params;
  return (
    <Link href={`/dashboard/cruises/${cruiseId}`} className="text-sm underline">
      ← Back to cruise
    </Link>
  );
}