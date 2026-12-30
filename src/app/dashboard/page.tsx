import { Suspense } from "react";

import { HomeContent } from "./home/home-content";

export default function DashboardPage() {
  return (
    <main className="mx-auto w-full max-w-5xl p-6">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <HomeContent />
      </Suspense>
    </main>
  );
}