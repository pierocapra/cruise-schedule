"use client";

import { type FormEvent, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_SCHEDULING_NOTES_CHARS,
  prepareSchedulingNotes,
} from "@/lib/scheduling/scheduling-notes";

import { saveSchedulingNotes } from "./actions";

type SchedulingNotesFormProps = {
  cruiseId: string;
  initialNotes: string | null;
  // Tells the parent whether the box differs from what's saved.
  onDirtyChange: (dirty: boolean) => void;
};

export function SchedulingNotesForm({
  cruiseId,
  initialNotes,
  onDirtyChange,
}: SchedulingNotesFormProps) {
  const [text, setText] = useState(initialNotes ?? "");
  const [savedText, setSavedText] = useState(initialNotes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  const dirty = text !== savedText;

  function handleChange(next: string) {
    setText(next);
    setSaved(false);
    onDirtyChange(next !== savedText);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    // Instant feedback; the action checks again.
    const check = prepareSchedulingNotes(text);
    if (!check.ok) {
      setError(check.message);
      return;
    }

    startTransition(async () => {
      try {
        const result = await saveSchedulingNotes(cruiseId, text);

        if (result.ok) {
          const stored = result.notes ?? "";
          setText(stored);
          setSavedText(stored);
          setSaved(true);
          onDirtyChange(false);
        } else {
          setError(result.message);
        }
      } catch (err) {
        console.error("SchedulingNotesForm: save call failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <label htmlFor="scheduling-notes" className="text-sm font-medium">
        Notes for this cruise <span className="font-normal text-muted-foreground">(optional)</span>
      </label>
      <Textarea
        id="scheduling-notes"
        value={text}
        onChange={(event) => handleChange(event.target.value)}
        maxLength={MAX_SCHEDULING_NOTES_CHARS}
        rows={4}
        disabled={isPending}
        placeholder="e.g. Mina Williams has no shows this week. The guest act on the 12th needs no dancers."
      />

      <p className="max-w-prose text-xs text-muted-foreground">
        Anything the AI should know for this cruise only. Your general scheduling
        guidelines in Settings still apply. When you mention someone, write their
        full name exactly as it appears on the Crew screen.
      </p>

      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" variant="outline" disabled={isPending || !dirty}>
          {isPending ? "Saving…" : "Save notes"}
        </Button>
        <span className="text-xs text-muted-foreground">
          {text.length} / {MAX_SCHEDULING_NOTES_CHARS}
        </span>
        {saved && <span className="text-xs text-muted-foreground">Saved</span>}
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}