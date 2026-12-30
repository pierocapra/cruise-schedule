import { Suspense } from "react";

import { PersonContent } from "./person-content";

type PersonPageProps = {
  params: Promise<{ cruiseId: string; crewMemberId: string }>;
};

// Awaits nothing: params goes straight to the Suspense child (cacheComponents).
export default function SchedulePersonPage({ params }: PersonPageProps) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <Suspense fallback={<p className="text-muted-foreground">Loading schedule…</p>}>
        <PersonContent params={params} />
      </Suspense>
    </main>
  );
}