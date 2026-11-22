"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

import { deactivateCrewMember, reactivateCrewMember } from "./actions";

type ActiveToggleButtonProps = {
  crewMemberId: string;
  // true = the crew member is active, so this button deactivates them.
  active: boolean;
};

export function ActiveToggleButton({ crewMemberId, active }: ActiveToggleButtonProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    setError(null);

    startTransition(async () => {
      try {
        const result = active
          ? await deactivateCrewMember(crewMemberId)
          : await reactivateCrewMember(crewMemberId);

        if (!result.ok) {
          setError(result.message);
        }
        // On success the page revalidates and the row moves to its new section.
      } catch (err) {
        console.error("ActiveToggleButton: call failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={handleClick}
        disabled={isPending}
      >
        {active
          ? isPending
            ? "Deactivating…"
            : "Deactivate"
          : isPending
            ? "Reactivating…"
            : "Reactivate"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}