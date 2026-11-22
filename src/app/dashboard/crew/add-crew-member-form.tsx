"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  emptyCrewFormValues,
  toCrewMemberInput,
  type CrewFormValues,
} from "@/lib/crew/crew-form-values";
import { crewMemberSchema } from "@/lib/crew/crew-schema";

import { createCrewMember, reactivateCrewMember } from "./actions";
import { CrewFormFields } from "./crew-form-fields";

const NETWORK_ERROR = "Could not reach the server. Check your connection and try again.";

export function AddCrewMemberForm() {
  const [values, setValues] = useState<CrewFormValues>(emptyCrewFormValues);
  const [error, setError] = useState<string | null>(null);
  // Set when the name matches someone in the inactive crew: the manager then
  // chooses between reactivating them and adding a new person.
  const [inactiveMatchId, setInactiveMatchId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function setField(key: keyof CrewFormValues, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    // The match was for the name as it was; any edit makes it stale.
    setInactiveMatchId(null);
  }

  function reset() {
    setValues(emptyCrewFormValues);
    setError(null);
    setInactiveMatchId(null);
  }

  function submit(ignoreInactiveMatch: boolean) {
    setError(null);

    const input = toCrewMemberInput(values);

    // Instant feedback; createCrewMember re-validates server-side.
    const parsed = crewMemberSchema.safeParse(input);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    startTransition(async () => {
      try {
        const result = await createCrewMember(input, { ignoreInactiveMatch });

        if (result.ok) {
          reset();
        } else {
          setError(result.message);
          setInactiveMatchId(result.inactiveMatchId ?? null);
        }
      } catch (err) {
        console.error("AddCrewMemberForm: create call failed", err);
        setError(NETWORK_ERROR);
      }
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submit(false);
  }

  function handleReactivate() {
    if (!inactiveMatchId) return;
    const crewMemberId = inactiveMatchId;
    setError(null);

    startTransition(async () => {
      try {
        const result = await reactivateCrewMember(crewMemberId);

        if (result.ok) {
          reset();
        } else {
          setError(result.message);
        }
      } catch (err) {
        console.error("AddCrewMemberForm: reactivate call failed", err);
        setError(NETWORK_ERROR);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <h2 className="text-sm font-medium">Add crew member</h2>

      <CrewFormFields values={values} onChange={setField} />

      <Button type="submit" disabled={isPending}>
        {isPending ? "Adding…" : "Add crew member"}
      </Button>

      {error && (
        <div role="alert" className="space-y-2">
          <p className="text-sm text-destructive">{error}</p>

          {inactiveMatchId && (
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                disabled={isPending}
                onClick={handleReactivate}
              >
                Reactivate
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => submit(true)}
              >
                Add as a new person
              </Button>
            </div>
          )}
        </div>
      )}
    </form>
  );
}