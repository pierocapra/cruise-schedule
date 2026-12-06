"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";

import { TextLink } from "@/components/links";
import { Button } from "@/components/ui/button";

import { type DraftScheduleResult, draftSchedule } from "./actions";

type DraftButtonProps = {
  cruiseId: string;
  // Drafts already exist: running again replaces them, so confirm first.
  hasDrafts: boolean;
  // Set when something on the page must happen first (e.g. unsaved notes).
  disabledReason?: string | null;
};

type Message = {
  kind: "success" | "error";
  text: string;
  link?: { href: string; label: string };
};

function count(n: number, one: string, many: string): string {
  return n === 1 ? `1 ${one}` : `${n} ${many}`;
}

function successText(result: Extract<DraftScheduleResult, { ok: true }>): string {
  const parts = [`Drafted ${count(result.drafted, "assignment", "assignments")}.`];
  if (result.skipped > 0) {
    parts.push(`${count(result.skipped, "suggestion was", "suggestions were")} skipped.`);
  }
  if (result.unstaffedEvents > 0) {
    parts.push(`${count(result.unstaffedEvents, "event was", "events were")} left without crew.`);
  }
  return parts.join(" ");
}

export function DraftButton({ cruiseId, hasDrafts, disabledReason  }: DraftButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [isPending, startTransition] = useTransition();
  const cruisePath = `/dashboard/cruises/${cruiseId}`;

  function runDraft() {
    setConfirming(false);
    setMessage(null);

    startTransition(async () => {
      try {
        const result = await draftSchedule(cruiseId);

        if (result.ok) {
          setMessage({ kind: "success", text: successText(result) });
          return;
        }

        setMessage({
          kind: "error",
          text: result.message,
          link: result.needsReview
            ? { href: `${cruisePath}/review`, label: "Go to Review" }
            : result.needsCrew
              ? { href: `${cruisePath}/crew`, label: "Go to Crew on board" }
              : undefined,
        });
      } catch (err) {
        console.error("DraftButton: draft call failed", err);
        setMessage({
          kind: "error",
          text: "Could not reach the server. Check your connection and try again.",
        });
      }
    });
  }

  function handleClick() {
    if (disabledReason) return;
    setMessage(null);
    if (hasDrafts) {
      setConfirming(true);
    } else {
      runDraft();
    }
  }

  return (
    <div className="space-y-2">
      {confirming ? (
        <div className="max-w-prose space-y-2 rounded-md border p-3">
           <p className="text-sm">
            Drafting again replaces the current drafts on events that have no
            accepted crew and aren&apos;t marked Ready. Accepted calls and
            Ready events are kept as they are.
          </p>
          <div className="flex gap-2">
            <Button type="button" onClick={runDraft} disabled={isPending || Boolean(disabledReason)}>
              <Sparkles />
              Replace draft
            </Button>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" disabled={isPending || Boolean(disabledReason)} onClick={handleClick}>
          <Sparkles />
          {isPending ? "Drafting… this can take up to a minute" : "Draft with AI"}
        </Button>
      )}

      {disabledReason && !isPending && (
        <p className="text-sm text-muted-foreground">{disabledReason}</p>
      )}
      
      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={`text-sm ${
            message.kind === "error" ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {message.text}
          {message.link && (
            <>
              {" "}
              <TextLink href={message.link.href}>{message.link.label}</TextLink>
            </>
          )}
        </p>
      )}
    </div>
  );
}