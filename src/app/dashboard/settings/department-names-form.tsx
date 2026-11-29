"use client";

import { type FormEvent, useOptimistic, useState, useTransition } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MAX_DEPARTMENT_NAME_CHARS,
  MAX_DEPARTMENT_NAMES,
  prepareDepartmentName,
} from "@/lib/extraction/department-name-rules";

import {
  addDepartmentName,
  removeDepartmentName,
  type DepartmentNameResult,
} from "./actions";

type DepartmentName = { id: string; name: string };

type NamesChange =
  | { type: "add"; name: string }
  | { type: "remove"; id: string };

// Applies one pending change while the server call runs. A new name has no
// id yet, so it gets a temporary one; the real list replaces it afterwards.
function applyChange(names: DepartmentName[], change: NamesChange): DepartmentName[] {
  if (change.type === "add") {
    return [...names, { id: `pending:${change.name}`, name: change.name }];
  }
  return names.filter((name) => name.id !== change.id);
}

type DepartmentNamesFormProps = {
  names: DepartmentName[];
};

export function DepartmentNamesForm({ names }: DepartmentNamesFormProps) {
  const [shownNames, applyShownChange] = useOptimistic(names, applyChange);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(change: NamesChange, call: () => Promise<DepartmentNameResult>, onSuccess?: () => void) {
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
        console.error("DepartmentNamesForm: update call failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Same rules as the server, checked first for an instant message.
    const check = prepareDepartmentName(
      newName,
      shownNames.map((name) => name.name),
    );
    if (!check.ok) {
      setError(check.message);
      return;
    }

    run(
      { type: "add", name: check.name },
      () => addDepartmentName(check.name),
      () => setNewName(""),
    );
  }

  function handleRemove(id: string) {
    run({ type: "remove", id }, () => removeDepartmentName(id));
  }

  const isFull = shownNames.length >= MAX_DEPARTMENT_NAMES;

  return (
    <div className="space-y-3">
      <div className="space-y-2 text-sm">
        <p>
          When you run <strong>Extract with AI</strong>, the AI reads the whole
          entertainment schedule and keeps only the rows that belong to your
          department. It recognises them by the department name written on each
          row. Add every name your department appears under, for example
          &ldquo;Production Theatre&rdquo;, &ldquo;Production Cast&rdquo; or
          &ldquo;Theatre&rdquo;.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
          <li>
            Write each name as it appears on the schedule. Capital letters
            don&apos;t matter, and the AI also recognises small variations such as
            abbreviations.
          </li>
          <li>
            The AI is told to keep a row only when its department matches one of
            these names, never because of the venue. For example, a guest act in
            the Theatre is left out unless its department is one of yours. It can
            occasionally get this wrong, which is why you check every event on the
            Review page before scheduling.
          </li>
          <li>
            Changing this list only affects schedules you extract from now on.
            Events you&apos;ve already extracted stay as they are.
          </li>
          <li>You can add up to {MAX_DEPARTMENT_NAMES} names.</li>
        </ul>
      </div>

      {shownNames.length === 0 ? (
        <p className="text-sm text-warning">
          No department names yet. Add at least one before you extract a schedule.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2" aria-label="Your department names">
          {shownNames.map((name) => (
            <li
              key={name.id}
              className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-sm"
            >
              {name.name}
              <button
                type="button"
                onClick={() => handleRemove(name.id)}
                disabled={isPending || name.id.startsWith("pending:")}
                aria-label={`Remove ${name.name}`}
                className="text-muted-foreground hover:text-foreground disabled:opacity-50"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} className="flex items-center gap-2">
        <Input
          type="text"
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          maxLength={MAX_DEPARTMENT_NAME_CHARS}
          disabled={isPending || isFull}
          placeholder={isFull ? "List is full" : "Department name as on the schedule"}
          aria-label="New department name"
          className="max-w-xs"
        />
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={isPending || isFull || newName.trim() === ""}
        >
          Add
        </Button>
        <span className="text-xs text-muted-foreground">
          {shownNames.length} of {MAX_DEPARTMENT_NAMES}
        </span>
      </form>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}