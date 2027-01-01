import type { ReactNode } from "react";

import { requireUser } from "@/lib/auth";

import { ExtractionNotesPanel } from "./extraction-notes-panel";

type ExtractionNotesSectionProps = { cruiseId: string; children: ReactNode };

/** Loads this cruise's extraction notes and shows them above the file list. */
export async function ExtractionNotesSection({
  cruiseId,
  children,
}: ExtractionNotesSectionProps) {
  const { supabase } = await requireUser();

  const { data: cruise, error } = await supabase
    .from("cruises")
    .select("extraction_notes")
    .eq("id", cruiseId)
    .maybeSingle();

  if (error || !cruise) {
    // No box rather than an empty one: saving that would erase the notes.
    console.error("ExtractionNotesSection: load failed", { cruiseId, error });
    return (
      <div className="space-y-6">
        <p className="text-sm text-destructive">Could not load your extraction notes.</p>
        {children}
      </div>
    );
  }

  return (
    <ExtractionNotesPanel cruiseId={cruiseId} initialNotes={cruise.extraction_notes ?? ""}>
      {children}
    </ExtractionNotesPanel>
  );
}