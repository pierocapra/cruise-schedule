"use client";

import { useId, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { copyCrewFromCruise } from "./actions";

type CopyCrewFormProps = {
  cruiseId: string;
  // Other cruises, newest first, with labels already formatted by the server.
  sources: { value: string; label: string }[];
  defaultSourceId: string;
};

type Message = { kind: "success" | "error"; text: string };

export function CopyCrewForm({ cruiseId, sources, defaultSourceId }: CopyCrewFormProps) {
  const labelId = useId();
  const [sourceId, setSourceId] = useState(defaultSourceId);
  const [message, setMessage] = useState<Message | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCopy() {
    setMessage(null);
    const sourceLabel = sources.find((source) => source.value === sourceId)?.label;

    startTransition(async () => {
      try {
        const result = await copyCrewFromCruise(cruiseId, sourceId);

        if (!result.ok) {
          setMessage({ kind: "error", text: result.message });
          return;
        }

        const parts = [
          result.added === 0
            ? `Everyone from ${sourceLabel} is already on board.`
            : `Added ${result.added} from ${sourceLabel}.`,
        ];
        if (result.skippedInactive > 0) {
          parts.push(
            result.skippedInactive === 1
              ? "1 inactive person skipped."
              : `${result.skippedInactive} inactive people skipped.`,
          );
        }
        setMessage({ kind: "success", text: parts.join(" ") });
      } catch (err) {
        console.error("CopyCrewForm: copy call failed", err);
        setMessage({
          kind: "error",
          text: "Could not reach the server. Check your connection and try again.",
        });
      }
    });
  }

  return (
    <div className="space-y-2">
      <span id={labelId} className="text-sm font-medium">
        Copy crew from
      </span>
      <div className="flex items-center gap-2">
        <Select
          items={sources}
          value={sourceId}
          onValueChange={(next) => {
            if (next !== null) {
              setSourceId(next);
              setMessage(null);
            }
          }}
        >
          <SelectTrigger aria-labelledby={labelId} className="min-w-0 flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sources.map((source) => (
              <SelectItem key={source.value} value={source.value}>
                {source.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" disabled={isPending} onClick={handleCopy}>
          {isPending ? "Copying…" : "Copy"}
        </Button>
      </div>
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