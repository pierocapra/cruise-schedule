import { Suspense } from "react";

import { FormListLayout } from "@/components/form-list-layout";

import { AddCrewMemberForm } from "./add-crew-member-form";
import { CrewContent } from "./crew-content";

// The page itself awaits nothing (cacheComponents): only CrewContent, inside
// Suspense, reads the session and the database.
export default function CrewPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <h1 className="text-xl font-semibold">Crew</h1>
      <FormListLayout
        form={<AddCrewMemberForm />}
        list={
          <Suspense fallback={<p className="text-muted-foreground">Loading crew…</p>}>
            <CrewContent />
          </Suspense>
        }
      />
    </main>
  );
}