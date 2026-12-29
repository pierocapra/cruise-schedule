"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PeopleGroup } from "@/lib/scheduling/person-schedule";

type PersonSelectProps = {
  cruiseId: string;
  groups: PeopleGroup[];
  /** The person being viewed; none on the Schedule page. */
  currentId?: string;
};

/** Choosing a person opens their page. */
export function PersonSelect({ cruiseId, groups, currentId }: PersonSelectProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Base UI needs value → label pairs to show the chosen name when closed.
  const items = groups.flatMap((group) =>
    group.people.map((person) => ({ value: person.id, label: person.name })),
  );

  function handleChange(next: string | null) {
    if (next === null || next === currentId) return;
    startTransition(() => {
      router.push(`/dashboard/cruises/${cruiseId}/schedule/people/${next}`);
    });
  }

  return (
    <Select
      items={items}
      value={currentId ?? null}
      onValueChange={handleChange}
      disabled={isPending}
    >
      <SelectTrigger aria-label="View a crew member" className="min-w-48">
        <SelectValue placeholder="View a crew member" />
      </SelectTrigger>
      <SelectContent>
        {groups.map((group) => (
          <SelectGroup key={group.label}>
            <SelectLabel>{group.label}</SelectLabel>
            {group.people.map((person) => (
              <SelectItem key={person.id} value={person.id}>
                {person.name}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}