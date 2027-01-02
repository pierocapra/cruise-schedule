"use client";

import { useState } from "react";
import { ChevronRight, Sparkles } from "lucide-react";

import { TextLink } from "@/components/links";

import { DraftButton } from "./draft-button";
import { SchedulingNotesForm } from "./scheduling-notes-form";

type SchedulePanelProps = {
  cruiseId: string;
  initialNotes: string | null;
  hasDrafts: boolean;
  /** Open on arrival: nobody is assigned yet, so drafting is the next step. */
  startOpen: boolean;
  /** Demo visitors get a saved draft: say so above the button. */
  isDemo: boolean;
};

// Holds the one piece of shared state: unsaved notes block drafting,
// because the AI only reads saved notes. Collapsing only hides the content,
// so unsaved notes survive it.
export function SchedulePanel({
  cruiseId,
  initialNotes,
  hasDrafts,
  startOpen,
  isDemo,
}: SchedulePanelProps) {  
  const [notesDirty, setNotesDirty] = useState(false);
  // Our own state, not the prop: a re-render after drafting must not
  // snap the panel shut while the result message is showing.
  const [open, setOpen] = useState(startOpen);

  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="group rounded-lg border"
    >
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-2.5 text-sm hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-open:rotate-90"
        />
        <Sparkles aria-hidden="true" className="size-4 shrink-0 text-primary" />
        <span className="font-medium">Draft with AI</span>
        <span className="text-muted-foreground">
          {hasDrafts
            ? "· notes for the AI and re-drafting"
            : "· suggest a first schedule from your guidelines and notes"}
        </span>
        {notesDirty && (
          <span className="ml-auto text-xs font-medium text-amber-700 dark:text-amber-400">
            Unsaved notes
          </span>
        )}
      </summary>

      <div className="space-y-6 border-t px-4 py-4">
        <SchedulingNotesForm
          cruiseId={cruiseId}
          initialNotes={initialNotes}
          onDirtyChange={setNotesDirty}
        />

        <div className="space-y-2">
          <p className="max-w-prose text-sm text-muted-foreground">
            The AI suggests who works each event, using your{" "}
            <TextLink href="/dashboard/settings">scheduling guidelines</TextLink>, the notes
            above and who did which duties on recent cruises. Everything it suggests stays a
            draft until you accept it, and accepted work is never changed by a new draft.
          </p>
          {isDemo && (
            <p className="max-w-prose text-sm font-medium">
              In the demo this is a saved answer, not live AI, so your guidelines and notes
              don&apos;t change it.
            </p>
          )}
          <DraftButton
            cruiseId={cruiseId}
            hasDrafts={hasDrafts}
            disabledReason={
              notesDirty ? "Save your notes first: the AI only reads saved notes." : null
            }
          />
        </div>
      </div>
    </details>
  );
}