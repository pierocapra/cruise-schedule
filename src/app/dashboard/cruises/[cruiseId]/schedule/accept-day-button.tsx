"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";

import { acceptDay } from "./actions";

type AcceptDayButtonProps = {
  cruiseId: string;
  /** YYYY-MM-DD. */
  day: string;
  /** Only this person's calls (person page, 10d); omit for everyone. */
  crewMemberId?: string;
  /** An open error touches this day (DaySummary.hasError). */
  blocked: boolean;
};

type Message = {
  kind: "error" | "info";
  text: string;
  /** Problem lines under the message ("Jade Smith: Not on board this cruise"). */
  lines?: string[];
};

export function AcceptDayButton({ cruiseId, day, crewMemberId, blocked }: AcceptDayButtonProps) {
  // Set when the server asked for confirmation: the lines to show.
  const [warnings, setWarnings] = useState<string[] | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(acknowledgeWarnings: boolean) {
    setMessage(null);

    startTransition(async () => {
      try {
        const result = await acceptDay({ cruiseId, day, crewMemberId, acknowledgeWarnings });

        switch (result.status) {
          case "accepted":
            // The page refreshes: the day turns green and, with no drafts
            // left, the calendar stops showing this button.
            setWarnings(null);
            return;
          case "needs_confirm":
            setWarnings(result.warnings);
            return;
          case "blocked":
            setWarnings(null);
            setMessage({ kind: "error", text: result.message, lines: result.problems });
            return;
          case "nothing":
            setWarnings(null);
            setMessage({ kind: "info", text: result.message });
            return;
          case "error":
            setMessage({ kind: "error", text: result.message });
            return;
        }
      } catch (err) {
        console.error("AcceptDayButton: accept call failed", err);
        setMessage({
          kind: "error",
          text: "Could not reach the server. Check your connection and try again.",
        });
      }
    });
  }

  return (
    <div className="space-y-2">
      {warnings ? (
        <div className="space-y-2 rounded-md border p-2">
          <p className="text-xs font-medium">Accept anyway?</p>
          <ul className="space-y-1 text-xs text-muted-foreground">
            {warnings.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={isPending} onClick={() => run(true)}>
              {isPending ? "Accepting…" : "Accept anyway"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() => setWarnings(null)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="w-full"
          disabled={blocked || isPending}
          onClick={() => run(false)}
        >
          <Check />
          {isPending ? "Accepting…" : "Accept day"}
        </Button>
      )}

      {blocked && !warnings && (
        <p className="text-xs text-muted-foreground">Fix the problem first.</p>
      )}

      {message && (
        <div
          role={message.kind === "error" ? "alert" : "status"}
          className={`text-xs ${
            message.kind === "error" ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          <p>{message.text}</p>
          {message.lines && message.lines.length > 0 && (
            <ul className="mt-1 space-y-1">
              {message.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}