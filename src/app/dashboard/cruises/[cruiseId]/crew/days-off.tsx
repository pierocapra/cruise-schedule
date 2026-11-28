"use client";

import { type FormEvent, useOptimistic, useState, useTransition } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { checkDayOff } from "@/lib/crew/day-off";

import { addDayOff, removeDayOff, type DayOffResult } from "./actions";

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function formatDay(isoDate: string): string {
  return dayFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

type DaysOffChange = { type: "add" | "remove"; day: string };

// Applies one pending change to the list shown while the server call runs.
function applyChange(days: string[], change: DaysOffChange): string[] {
  if (change.type === "add") {
    return days.includes(change.day) ? days : [...days, change.day].sort();
  }
  return days.filter((day) => day !== change.day);
}

type DaysOffProps = {
  cruiseId: string;
  crewMemberId: string;
  name: string;
  days: string[];
  startDate: string;
  endDate: string;
};

export function DaysOff({
  cruiseId,
  crewMemberId,
  name,
  days,
  startDate,
  endDate,
}: DaysOffProps) {
  const [shownDays, applyShownChange] = useOptimistic(days, applyChange);
  const [newDay, setNewDay] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(change: DaysOffChange, call: () => Promise<DayOffResult>, onSuccess?: () => void) {
    setError(null);

    startTransition(async () => {
      applyShownChange(change);

      try {
        const result = await call();

        if (!result.ok) {
          setError(result.message);
        } else {
          onSuccess?.();
        }
      } catch (err) {
        console.error("DaysOff: update call failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Same rule as the server, checked first for an instant message.
    const check = checkDayOff(newDay, { start_date: startDate, end_date: endDate });
    if (!check.ok) {
      setError(check.message);
      return;
    }

    run(
      { type: "add", day: check.day },
      () => addDayOff(cruiseId, crewMemberId, check.day),
      () => setNewDay(""),
    );
  }

  function handleRemove(day: string) {
    run({ type: "remove", day }, () => removeDayOff(cruiseId, crewMemberId, day));
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pl-7">
      <span className="text-xs text-muted-foreground">Days off:</span>

      {shownDays.length === 0 && (
        <span className="text-xs text-muted-foreground">none</span>
      )}

      {shownDays.map((day) => (
        <span
          key={day}
          className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs"
        >
          {formatDay(day)}
          <button
            type="button"
            onClick={() => handleRemove(day)}
            disabled={isPending}
            aria-label={`Remove day off ${formatDay(day)} for ${name}`}
            className="text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}

      <form onSubmit={handleAdd} className="flex items-center gap-2">
        <Input
          type="date"
          value={newDay}
          onChange={(event) => setNewDay(event.target.value)}
          min={startDate}
          max={endDate}
          disabled={isPending}
          aria-label={`Add a day off for ${name}`}
          className="h-7 w-auto text-xs"
        />
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={isPending || newDay === ""}
        >
          Add
        </Button>
      </form>

      {error && (
        <p role="alert" className="w-full text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}