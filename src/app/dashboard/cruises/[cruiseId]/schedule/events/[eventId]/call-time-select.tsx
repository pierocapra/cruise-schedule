"use client";

import { useOptimistic, useState, useTransition } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { callOffsetLabel, callOffsetOptions } from "@/lib/scheduling/event-screen";

import { updateCallTime } from "./actions";

type CallTimeSelectProps = {
  cruiseId: string;
  assignmentId: string;
  /** For the screen-reader label: "Call time for Jade Ferreira". */
  name: string;
  /** The saved offset. */
  offsetMinutes: number;
  /** The event's start, so each choice shows its clock time. */
  startTime: string | null;
};

export function CallTimeSelect({
  cruiseId,
  assignmentId,
  name,
  offsetMinutes,
  startTime,
}: CallTimeSelectProps) {
  // Shows the new choice at once; falls back to the saved value if saving fails.
  const [shownOffset, setShownOffset] = useOptimistic(offsetMinutes);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Always includes the saved offset, even an unusual one the AI picked.
  const items = callOffsetOptions(offsetMinutes).map((offset) => ({
    value: String(offset),
    label: callOffsetLabel(offset, startTime),
  }));

  function handleChange(next: string | null) {
    if (next === null) return;
    const offset = Number(next);
    if (offset === shownOffset) return;

    setError(null);
    startTransition(async () => {
      setShownOffset(offset);
      try {
        const result = await updateCallTime(cruiseId, assignmentId, offset);
        if (!result.ok) setError(result.message);
      } catch (err) {
        console.error("CallTimeSelect: update failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  return (
    <div className="space-y-1">
      <Select
        items={items}
        value={String(shownOffset)}
        onValueChange={handleChange}
        disabled={isPending}
      >
        <SelectTrigger aria-label={`Call time for ${name}`} className="w-full min-w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}