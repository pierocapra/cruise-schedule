import { useId } from "react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CREW_GROUPS,
  MAX_CREW_CONTACT_CHARS,
  MAX_CREW_NAME_CHARS,
  MAX_CREW_ROLE_CHARS,
} from "@/lib/crew/crew-form-constants";
import type { CrewFormValues } from "@/lib/crew/crew-form-values";
import { CREW_GROUP_LABELS } from "@/lib/crew/crew-labels";

const groupItems = CREW_GROUPS.map((group) => ({
  value: group,
  label: CREW_GROUP_LABELS[group],
}));

type CrewFormFieldsProps = {
  values: CrewFormValues;
  onChange: (key: keyof CrewFormValues, value: string) => void;
};

// The inputs shared by the add form and the row edit form.
export function CrewFormFields({ values, onChange }: CrewFormFieldsProps) {
  const groupLabelId = useId();

  return (
    <>
      <Input
        type="text"
        value={values.name}
        onChange={(event) => onChange("name", event.target.value)}
        maxLength={MAX_CREW_NAME_CHARS}
        placeholder="Name, as the manager will write it in notes"
        aria-label="Name"
      />

      <div className="flex gap-3">
        <div className="flex-1 text-sm">
          <span id={groupLabelId}>Group</span>
          <Select
            items={groupItems}
            value={values.crew_group === "" ? null : values.crew_group}
            onValueChange={(next) => {
              if (next !== null) onChange("crew_group", next);
            }}
          >
            <SelectTrigger aria-labelledby={groupLabelId} className="mt-1 w-full">
              <SelectValue placeholder="Choose a group" />
            </SelectTrigger>
            <SelectContent>
              {groupItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <label className="flex-1 text-sm">
          Role
          <Input
            type="text"
            value={values.role}
            onChange={(event) => onChange("role", event.target.value)}
            maxLength={MAX_CREW_ROLE_CHARS}
            placeholder="e.g. Dancer, Sound tech"
            className="mt-1"
          />
        </label>
      </div>

      <Input
        type="text"
        value={values.contact}
        onChange={(event) => onChange("contact", event.target.value)}
        maxLength={MAX_CREW_CONTACT_CHARS}
        placeholder="Contact (optional): email or phone"
        aria-label="Contact"
      />
    </>
  );
}