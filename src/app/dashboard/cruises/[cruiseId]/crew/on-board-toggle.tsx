"use client";

import { useOptimistic, useState, useTransition } from "react";

import { Checkbox } from "@/components/ui/checkbox";

import { setOnBoard } from "./actions";

type OnBoardToggleProps = {
  cruiseId: string;
  crewMemberId: string;
  onBoard: boolean;
  name: string;
  role: string;
};

export function OnBoardToggle({
  cruiseId,
  crewMemberId,
  onBoard,
  name,
  role,
}: OnBoardToggleProps) {
  // Shows the new value immediately; React drops it back to the real prop
  // value once the transition ends (so a failed call un-ticks itself).
  const [shownOnBoard, setShownOnBoard] = useOptimistic(onBoard);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCheckedChange(next: boolean) {
    setError(null);

    startTransition(async () => {
      setShownOnBoard(next);

      try {
        const result = await setOnBoard(cruiseId, crewMemberId, next);

        if (!result.ok) {
          setError(result.message);
        }
      } catch (err) {
        console.error("OnBoardToggle: update call failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  return (
    <div className="space-y-1">
      <label className="flex items-center gap-3">
        <Checkbox
          checked={shownOnBoard}
          onCheckedChange={handleCheckedChange}
          disabled={isPending}
        />
        <span>
          <span className="font-medium">{name}</span>
          <span className="text-xs text-muted-foreground"> · {role}</span>
        </span>
      </label>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}