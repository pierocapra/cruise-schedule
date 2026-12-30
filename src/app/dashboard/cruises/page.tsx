import { Suspense } from "react";

import { CreateCruiseForm } from "./create-cruise-form";
import { CruisesContent } from "./cruises-content";
import { FormListLayout } from "@/components/form-list-layout";

export default function CruisesPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <h1 className="text-xl font-semibold">Cruises</h1>
      <FormListLayout
        form={<CreateCruiseForm />}
        list={
          <Suspense fallback={<p>Loading cruises…</p>}>
            <CruisesContent />
          </Suspense>
        }
      />
    </main>
  );
}