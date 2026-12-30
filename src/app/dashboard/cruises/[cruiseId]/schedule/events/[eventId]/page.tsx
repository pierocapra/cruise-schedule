import { Suspense } from "react";

import { EventContent } from "./event-content";

type EventPageProps = {
  params: Promise<{ cruiseId: string; eventId: string }>;
};

// Awaits nothing: params goes straight to the Suspense child (cacheComponents).
export default function ScheduleEventPage({ params }: EventPageProps) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <Suspense fallback={<p className="text-muted-foreground">Loading event…</p>}>
        <EventContent params={params} />
      </Suspense>
    </main>
  );
}