import Link from "next/link";
import { Suspense } from "react";

import { FormListLayout } from "@/components/form-list-layout";

import { FilesContent } from "./files-content";
import { PasteForm } from "./paste-form";
import { UploadForm } from "./upload-form";
import { ArrowRight } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

type FilesPageProps = {
  params: Promise<{ cruiseId: string }>;
};

async function FilesPageBody({ params }: FilesPageProps) {
  const { cruiseId } = await params;

  return (
    <>
      <Link
        href={`/dashboard/cruises/${cruiseId}/review`}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        Review events
        <ArrowRight aria-hidden="true" />
      </Link>

      <FormListLayout
        form={
          <>
            <UploadForm cruiseId={cruiseId} />
            <PasteForm cruiseId={cruiseId} />
          </>
        }
        list={
          <Suspense fallback={<p className="text-muted-foreground">Loading files…</p>}>
            <FilesContent cruiseId={cruiseId} />
          </Suspense>
        }
      />
    </>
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