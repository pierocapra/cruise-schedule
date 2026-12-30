"use client";

import { Archive, ArchiveRestore } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

import { archiveCruise, restoreCruise } from "./actions";

// Orange, not red: archiving hides the cruise but can be undone.
const WARNING_BUTTON =
  "border-warning/50 bg-warning/10 text-warning hover:bg-warning/20 hover:text-warning";

type ArchiveToggleButtonProps = {
  cruiseId: string;
  // true = the cruise is archived, so this button restores it.
  archived: boolean;
};

export function ArchiveToggleButton({ cruiseId, archived }: ArchiveToggleButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run() {
    setError(null);

    startTransition(async () => {
      try {
        const result = archived
          ? await restoreCruise(cruiseId)
          : await archiveCruise(cruiseId);

        if (!result.ok) {
          setError(result.message);
        }
        // On success the page revalidates and re-renders in its new state.
      } catch (err) {
        console.error("ArchiveToggleButton: call failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  function handleCancel() {
    setError(null);
    setConfirming(false);
  }

  const errorMessage = error && (
    <p role="alert" className="text-xs text-destructive">
      {error}
    </p>
  );

  // Restoring is harmless, so it runs on the first click.
  if (archived) {
    return (
      <div className="space-y-1">
        <Button type="button" variant="outline" onClick={run} disabled={isPending}>
          <ArchiveRestore aria-hidden="true" />
          {isPending ? "Restoring…" : "Restore"}
        </Button>
        {errorMessage}
      </div>
    );
  }

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="outline"
        className={WARNING_BUTTON}
        onClick={() => setConfirming(true)}
      >
        <Archive aria-hidden="true" />
        Archive
      </Button>
    );
  }

  return (
    <div className="max-w-xs space-y-2 rounded-md border border-warning/50 bg-warning/10 p-3">
      <p className="text-sm">
        Archive this cruise? It will be hidden from your main list. You can
        restore it later.
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className={WARNING_BUTTON}
          onClick={run}
          disabled={isPending}
        >
          <Archive aria-hidden="true" />
          {isPending ? "Archiving…" : "Yes, archive"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={handleCancel}
          disabled={isPending}
        >
          Cancel
        </Button>
      </div>
      {errorMessage}
    </div>
  );
}