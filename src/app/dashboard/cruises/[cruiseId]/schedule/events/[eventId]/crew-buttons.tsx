"use client";

import { useState, useTransition } from "react";
import { Check, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";

import { type EventCrewResult, addAssignment, removeAssignment, setEventReady } from "./actions";

/** Runs one action: pending state, and the server's message if it refuses. */
function useEventAction() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<EventCrewResult>) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        // Success: the page re-renders from the server, which is the feedback.
        if (!result.ok) setError(result.message);
      } catch (err) {
        console.error("Event crew action failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  return { error, isPending, run };
}

function ErrorLine({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-xs text-destructive">
      {error}
    </p>
  );
}

export function RemoveCrewButton({
  cruiseId,
  assignmentId,
  name,
  eventTitle,
}: {
  cruiseId: string;
  assignmentId: string;
  name: string;
  /** For the screen-reader label when the page lists several events. */
  eventTitle?: string;
}) {
  const { error, isPending, run } = useEventAction();

  return (
    <div className="space-y-1">
        <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={`Remove ${name} from ${eventTitle ?? "this event"}`}
        disabled={isPending}
        onClick={() => run(() => removeAssignment(cruiseId, assignmentId))}
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
      >
        {isPending ? "Removing…" : "Remove"}
      </Button>
      <ErrorLine error={error} />
    </div>
  );
}

export function AddCrewButton({
  cruiseId,
  eventId,
  crewMemberId,
  name,
  warn,
}: {
  cruiseId: string;
  eventId: string;
  crewMemberId: string;
  name: string;
  /** A clash or a day off: the button says "Add anyway". */
  warn: boolean;
}) {
  const { error, isPending, run } = useEventAction();
  const label = warn ? "Add anyway" : "Add";

  return (
    <div className="space-y-1 text-right">
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={`${label}: ${name}`}
        disabled={isPending}
        onClick={() => run(() => addAssignment(cruiseId, eventId, crewMemberId))}
      >
        <Plus />
        {isPending ? "Adding…" : label}
      </Button>
      <ErrorLine error={error} />
    </div>
  );
}

export function ReadyButton({
  cruiseId,
  eventId,
  ready,
}: {
  cruiseId: string;
  eventId: string;
  /** The event is marked ready now. */
  ready: boolean;
}) {
  const { error, isPending, run } = useEventAction();

  return (
    <div className="space-y-1">
      <Button
        type="button"
        size="sm"
        variant={ready ? "outline" : "default"}
        disabled={isPending}
        onClick={() => run(() => setEventReady(cruiseId, eventId, !ready))}
      >
        <Check />
        {isPending ? "Saving…" : ready ? "Unmark ready" : "Mark ready"}
      </Button>
      <ErrorLine error={error} />
    </div>
  );
}