import { Suspense } from "react";

import { FormListLayout } from "@/components/form-list-layout";
import { requireUser } from "@/lib/auth";

import { FilesContent } from "./files-content";
import { PasteForm } from "./paste-form";
import { UploadForm } from "./upload-form";

import { ExtractionNotesSection } from "./extraction-notes-section";

type FilesPageProps = {
  params: Promise<{ cruiseId: string }>;
};

async function FilesPageBody({ params }: FilesPageProps) {
  const { cruiseId } = await params;
  const { user } = await requireUser();

  return (
    <FormListLayout
      form={
        user.isDemo ? (
          <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
            Here you would upload the ship&apos;s schedule or paste its text. In the demo, two
            schedules are already added for you. Press Extract with AI on &quot;Late
            changes&quot;: it returns an answer saved earlier, so your extraction notes
            don&apos;t change it.
          </p>
        ) : (
          <>
            <UploadForm cruiseId={cruiseId} />
            <PasteForm cruiseId={cruiseId} />
          </>
        )
      }
      list={
        <Suspense fallback={<p className="text-muted-foreground">Loading files…</p>}>
          <ExtractionNotesSection cruiseId={cruiseId}>
            <FilesContent cruiseId={cruiseId} />
          </ExtractionNotesSection>
        </Suspense>
      }
    />
  );
}

export default function FilesPage({ params }: FilesPageProps) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 p-6">
      <h1 className="text-xl font-semibold">Source files</h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <FilesPageBody params={params} />
      </Suspense>
    </main>
  );
}