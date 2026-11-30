"use client";

import { type FormEvent, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MAX_GUIDELINES_CHARS, prepareGuidelines } from "@/lib/scheduling/guidelines";

import { saveSchedulingGuidelines } from "./actions";

// UTC on purpose: this renders on the server first, and a fixed time zone
// keeps the server and browser output identical.
const savedFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

type GuidelinesFormProps = {
  initialText: string;
  savedAt: string | null;
};

export function GuidelinesForm({ initialText, savedAt }: GuidelinesFormProps) {
  const [text, setText] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleChange(next: string) {
    setText(next);
    setSaved(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    // Instant feedback; the action checks again.
    const check = prepareGuidelines(text);
    if (!check.ok) {
      setError(check.message);
      return;
    }

    startTransition(async () => {
      try {
        const result = await saveSchedulingGuidelines(text);

        if (result.ok) {
          setText(check.text);
          setSaved(true);
        } else {
          setError(result.message);
        }
      } catch (err) {
        console.error("GuidelinesForm: save call failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <Textarea
        value={text}
        onChange={(event) => handleChange(event.target.value)}
        maxLength={MAX_GUIDELINES_CHARS}
        rows={10}
        disabled={isPending}
        placeholder="e.g. Every show needs 4 dancers and 2 singers. Ana Lopez and Ben Carter shouldn't both work the late show. Aim for 2–3 hours of work per person per day."
        aria-label="Scheduling guidelines"
      />

      <p className="text-xs text-muted-foreground">
        Plain words for the AI drafting every cruise&apos;s schedule: staffing per
        show, rotations, daily hour targets. When you mention someone, write their
        full name exactly as it appears on the Crew screen. Staffing levels are not
        checked automatically, so review each draft.
      </p>

      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? "Saving…" : "Save"}
        </Button>
        <span className="text-xs text-muted-foreground">
          {text.length} / {MAX_GUIDELINES_CHARS}
        </span>
        {saved && <span className="text-xs text-muted-foreground">Saved</span>}
        {!saved && savedAt && (
          <span className="text-xs text-muted-foreground">
            Last saved {savedFormat.format(new Date(savedAt))} UTC
          </span>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}