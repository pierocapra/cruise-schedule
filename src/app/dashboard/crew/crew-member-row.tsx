"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  toCrewFormValues,
  toCrewMemberInput,
  type CrewFormValues,
} from "@/lib/crew/crew-form-values";
import { crewMemberSchema } from "@/lib/crew/crew-schema";

import { ActiveToggleButton } from "./active-toggle-button";
import { updateCrewMember } from "./actions";
import { CrewFormFields } from "./crew-form-fields";

type CrewMemberRowProps = {
  member: {
    id: string;
    name: string;
    crew_group: string;
    role: string;
    contact: string | null;
  };
};

// One active crew member: read-only with Edit and Deactivate, or the edit form.
export function CrewMemberRow({ member }: CrewMemberRowProps) {
  // null = not editing; an object = editing, holding the form's current values.
  const [values, setValues] = useState<CrewFormValues | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function setField(key: keyof CrewFormValues, value: string) {
    setValues((current) => (current ? { ...current, [key]: value } : current));
  }

  function handleEdit() {
    setError(null);
    setValues(toCrewFormValues(member));
  }

  function handleCancel() {
    setError(null);
    setValues(null);
  }

  function handleSubmit(submitEvent: React.FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (!values) return;
    setError(null);

    const input = toCrewMemberInput(values);

    // Instant feedback; updateCrewMember re-validates server-side.
    const parsed = crewMemberSchema.safeParse(input);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    startTransition(async () => {
      try {
        const result = await updateCrewMember(member.id, input);

        if (result.ok) {
          setValues(null);
        } else {
          setError(result.message);
        }
      } catch (err) {
        console.error("CrewMemberRow: update call failed", err);
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  if (values) {
    return (
      <form onSubmit={handleSubmit} className="space-y-3">
        <CrewFormFields values={values} onChange={setField} />

        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? "Saving…" : "Save"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleCancel}
          >
            Cancel
          </Button>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    );
  }

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-1">
        <p className="font-medium">{member.name}</p>
        <p className="text-xs text-muted-foreground">
          {member.role}
          {member.contact && ` · ${member.contact}`}
        </p>
      </div>
      <div className="flex items-start gap-1">
        <Button type="button" variant="ghost" size="sm" onClick={handleEdit}>
          Edit
        </Button>
        <ActiveToggleButton crewMemberId={member.id} active />
      </div>
    </div>
  );
}