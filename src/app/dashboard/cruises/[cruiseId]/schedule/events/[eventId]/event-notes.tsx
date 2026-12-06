"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MAX_EVENT_NOTES_CHARS } from "@/lib/extraction/event-notes";

import { updateEventNotes } from "./actions";

type EventNotesProps = {
  cruiseId: string;
  eventId: string;
  notes: string | null;
};

export function EventNotes({ cruiseId, eventId, notes }: EventNotesProps) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const tooLong = text.trim().length > MAX_EVENT_NOTES_CHARS;

  function startEditing() {
    // Start from the saved notes, not from an earlier cancelled edit.
    setText(notes ?? "");
    setError(null);
    setEditing(true);
  }

  function save() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await updateEventNotes(cruiseId, eventId, text);
        if (result.ok) {
          // The page re-renders with the saved notes.
          setEditing(false);
        } else {
          setError(result.message);
        }
      } catch (err) {
        console.error("EventNotes: save failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  if (editing) {
    return (
      <section className="space-y-3 rounded-lg border-2 border-primary/40 p-4">
        <h2 className="text-base font-semibold">Notes</h2>
        <Textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={5}
          autoFocus
          aria-label="Notes for this event"
          placeholder="e.g. Jade covers the quick change. Bring the spare mic."
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`text-xs tabular-nums ${tooLong ? "text-destructive" : "text-muted-foreground"}`}
          >
            {text.trim().length} / {MAX_EVENT_NOTES_CHARS}
          </span>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={save} disabled={isPending || tooLong}>
              {isPending ? "Saving…" : "Save notes"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setEditing(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="space-y-2 rounded-lg border border-dashed p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Notes</h2>
        <Button type="button" size="sm" variant="outline" onClick={startEditing}>
          {notes ? <Pencil /> : <Plus />}
          {notes ? "Edit notes" : "Add notes"}
        </Button>
      </div>

      {notes ? (
        <p className="whitespace-pre-line text-sm">{notes}</p>
      ) : (
        <p className="text-sm text-muted-foreground">No notes for this event yet.</p>
      )}

      <p className="text-xs text-muted-foreground">
        Shown with the event and read by the AI draft. Editing notes doesn&apos;t change
        accepted calls or the review.
      </p>
    </section>
  );
}