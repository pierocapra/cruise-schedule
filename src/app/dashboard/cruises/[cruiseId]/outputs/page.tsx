import { Suspense } from "react";

import { OutputsContent } from "./outputs-content";

type OutputsPageProps = {
  params: Promise<{ cruiseId: string }>;
  searchParams: Promise<{ day?: string | string[] }>;
};

// Awaits nothing: both promises go straight to the Suspense child (cacheComponents).
export default function OutputsPage({ params, searchParams }: OutputsPageProps) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <Suspense fallback={<p className="text-muted-foreground">Loading outputs…</p>}>
        <OutputsContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}