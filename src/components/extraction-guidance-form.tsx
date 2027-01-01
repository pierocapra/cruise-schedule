"use client";

import { type FormEvent, type ReactNode, useId, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_EXTRACTION_GUIDANCE_CHARS,
  prepareExtractionGuidance,
} from "@/lib/extraction/extraction-guidance";

type ExtractionGuidanceFormProps = {
  label: ReactNode;
  placeholder: string;
  help: ReactNode;
  initialText: string;
  /** The server action that stores the text. */
  save: (text: string) => Promise<{ ok: true } | { ok: false; message: string }>;
  /** Tells the parent whether the box differs from what's saved. */
  onDirtyChange?: (dirty: boolean) => void;
};

/** The same box for both levels: every cruise (Settings) and one cruise (Sources). */
export function ExtractionGuidanceForm({
  label,
  placeholder,
  help,
  initialText,
  save,
  onDirtyChange,
}: ExtractionGuidanceFormProps) {
  const id = useId();
  const [text, setText] = useState(initialText);
  const [savedText, setSavedText] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  const dirty = text !== savedText;

  function handleChange(next: string) {
    setText(next);
    setSaved(false);
    onDirtyChange?.(next !== savedText);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    // Instant feedback; the action checks again.
    const check = prepareExtractionGuidance(text);
    if (!check.ok) {
      setError(check.message);
      return;
    }

    startTransition(async () => {
      try {
        const result = await save(check.text);

        if (!result.ok) {
          setError(result.message);
          return;
        }

        setText(check.text);
        setSavedText(check.text);
        setSaved(true);
        onDirtyChange?.(false);
      } catch (err) {
        console.error("ExtractionGuidanceForm: save call failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Textarea
        id={id}
        value={text}
        onChange={(event) => handleChange(event.target.value)}
        maxLength={MAX_EXTRACTION_GUIDANCE_CHARS}
        rows={4}
        disabled={isPending}
        placeholder={placeholder}
      />

      <p className="max-w-prose text-xs text-muted-foreground">{help}</p>

      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" variant="outline" disabled={isPending || !dirty}>
          {isPending ? "Saving…" : "Save"}
        </Button>
        <span className="text-xs text-muted-foreground">
          {text.length} / {MAX_EXTRACTION_GUIDANCE_CHARS}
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