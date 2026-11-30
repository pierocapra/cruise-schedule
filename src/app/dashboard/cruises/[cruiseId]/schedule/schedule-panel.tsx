"use client";

import { useState } from "react";

import { DraftButton } from "./draft-button";
import { SchedulingNotesForm } from "./scheduling-notes-form";

type SchedulePanelProps = {
  cruiseId: string;
  initialNotes: string | null;
  hasDrafts: boolean;
};

// Holds the one piece of shared state: unsaved notes block drafting,
// because the AI only reads saved notes.
export function SchedulePanel({ cruiseId, initialNotes, hasDrafts }: SchedulePanelProps) {
  const [notesDirty, setNotesDirty] = useState(false);

  return (
    <div className="space-y-6">
      <SchedulingNotesForm
        cruiseId={cruiseId}
        initialNotes={initialNotes}
        onDirtyChange={setNotesDirty}
      />

      <div className="space-y-2">
        <p className="max-w-prose text-sm text-muted-foreground">
          The AI suggests who works each event, using your scheduling guidelines,
          the notes above and who did which duties on recent cruises. Everything it
          suggests stays a draft until you accept it, and accepted work is never
          changed by a new draft.
        </p>
        <DraftButton
          cruiseId={cruiseId}
          hasDrafts={hasDrafts}
          disabledReason={
            notesDirty ? "Save your notes first: the AI only reads saved notes." : null
          }
        />
      </div>
    </div>
  );
}