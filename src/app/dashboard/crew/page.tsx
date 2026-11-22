import { Suspense } from "react";

import { AddCrewMemberForm } from "./add-crew-member-form";
import { CrewContent } from "./crew-content";

// The page itself awaits nothing (cacheComponents): only CrewContent, inside
// Suspense, reads the session and the database.
export default function CrewPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 p-6">
      <h1 className="text-xl font-semibold">Crew</h1>
      <AddCrewMemberForm />
      <Suspense fallback={<p className="text-muted-foreground">Loading crew…</p>}>
        <CrewContent />
      </Suspense>
    </div>
  );
}