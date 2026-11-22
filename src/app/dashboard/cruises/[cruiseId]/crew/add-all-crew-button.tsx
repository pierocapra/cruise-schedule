"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

import { addAllActiveCrew } from "./actions";

type AddAllCrewButtonProps = {
  cruiseId: string;
  // Everyone active is already on board: nothing left to add.
  allOnBoard: boolean;
};

type Message = { kind: "success" | "error"; text: string };

export function AddAllCrewButton({ cruiseId, allOnBoard }: AddAllCrewButtonProps) {
  const [message, setMessage] = useState<Message | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    setMessage(null);

    startTransition(async () => {
      try {
        const result = await addAllActiveCrew(cruiseId);

        if (result.ok) {
          setMessage({
            kind: "success",
            text: result.added === 1 ? "Added 1 person." : `Added ${result.added} people.`,
          });
        } else {
          setMessage({ kind: "error", text: result.message });
        }
      } catch (err) {
        console.error("AddAllCrewButton: call failed", err);
        setMessage({
          kind: "error",
          text: "Could not reach the server. Check your connection and try again.",
        });
      }
    });
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        disabled={isPending || allOnBoard}
        onClick={handleClick}
      >
        {isPending ? "Adding…" : "Add all active crew"}
      </Button>
      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={`text-sm ${
            message.kind === "error" ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}