"use client";

import { createContext, type ReactNode, useContext, useState } from "react";

import { ExtractionGuidanceForm } from "@/components/extraction-guidance-form";
import { TextLink } from "@/components/links";

import { saveExtractionNotes } from "./actions";

const UnsavedNotesContext = createContext(false);

/** True while the notes box has unsaved changes: extracting would miss them. */
export function useUnsavedExtractionNotes(): boolean {
  return useContext(UnsavedNotesContext);
}

type ExtractionNotesPanelProps = {
  cruiseId: string;
  initialNotes: string;
  /** The file list: still rendered on the server, and passed through here. */
  children: ReactNode;
};

export function ExtractionNotesPanel({
  cruiseId,
  initialNotes,
  children,
}: ExtractionNotesPanelProps) {
  const [unsaved, setUnsaved] = useState(false);

  return (
    <UnsavedNotesContext value={unsaved}>
      <div className="space-y-6">
        <div className="rounded-xl border bg-card p-4">
          <ExtractionGuidanceForm
            label={
              <>
                Extraction notes for this cruise{" "}
                <span className="font-normal text-muted-foreground">(optional)</span>
              </>
            }
            placeholder='e.g. For each Production show, add an event on the same day at 10am called "Dress duties". Leave out everything on 24 December.'
            help={
              <>
                Ask the AI to add or leave out events, in plain words, one request per line.
                Save before you extract. Your extraction guidelines in{" "}
                <TextLink href="/dashboard/settings">Settings</TextLink> still apply. To use
                new notes on a file you have already extracted, delete its events and extract
                it again.
              </>
            }
            initialText={initialNotes}
            save={(text) => saveExtractionNotes(cruiseId, text)}
            onDirtyChange={setUnsaved}
          />
        </div>

        {children}
      </div>
    </UnsavedNotesContext>
  );
}