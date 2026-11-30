"use client";

import { useId, useOptimistic, useState, useTransition } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MAX_ROTATION_HISTORY_CRUISES,
  MIN_ROTATION_HISTORY_CRUISES,
} from "@/lib/scheduling/rotation-history";

import { saveRotationHistoryCruises } from "./actions";

const OPTIONS = Array.from(
  { length: MAX_ROTATION_HISTORY_CRUISES - MIN_ROTATION_HISTORY_CRUISES + 1 },
  (_, i) => {
    const n = MIN_ROTATION_HISTORY_CRUISES + i;
    return { value: String(n), label: n === 1 ? "Last cruise only" : `Last ${n} cruises` };
  },
);

type RotationHistoryFormProps = {
  initialValue: number;
};

export function RotationHistoryForm({ initialValue }: RotationHistoryFormProps) {
  const labelId = useId();
  // Shows the new choice at once; falls back to the saved value if it fails.
  const [shownValue, setShownValue] = useOptimistic(String(initialValue));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleChange(next: string | null) {
    if (next === null || next === shownValue) return;
    setError(null);
    setSaved(false);

    startTransition(async () => {
      setShownValue(next);

      try {
        const result = await saveRotationHistoryCruises(Number(next));
        if (result.ok) {
          setSaved(true);
        } else {
          setError(result.message);
        }
      } catch (err) {
        console.error("RotationHistoryForm: save call failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  return (
    <div className="space-y-2">
      <span id={labelId} className="text-sm font-medium">
        Rotation history
      </span>
      <div className="flex items-center gap-3">
        <Select items={OPTIONS} value={shownValue} onValueChange={handleChange}>
          <SelectTrigger aria-labelledby={labelId} className="w-48" disabled={isPending}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {isPending && <span className="text-xs text-muted-foreground">Saving…</span>}
        {saved && !isPending && <span className="text-xs text-muted-foreground">Saved</span>}
      </div>

      <p className="max-w-prose text-xs text-muted-foreground">
        When drafting, the AI looks at who did which duties on recent cruises, so
        recurring duties are shared out fairly. Choose fewer for a small team
        (everyone comes round again quickly), more for a big one.
      </p>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}