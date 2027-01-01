import type { CruiseFormValues } from "@/lib/cruises/cruise-form-values";
import {
  MAX_ITINERARY_NOTES_CHARS,
  MAX_SHIP_CHARS,
} from "@/lib/cruises/cruise-form-constants";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type CruiseFormFieldsProps = {
  values: CruiseFormValues;
  onChange: (key: keyof CruiseFormValues, value: string) => void;
};

// The inputs shared by the create form and the edit form.
export function CruiseFormFields({ values, onChange }: CruiseFormFieldsProps) {
  return (
    <>
      <Input
        type="text"
        value={values.ship}
        onChange={(event) => onChange("ship", event.target.value)}
        maxLength={MAX_SHIP_CHARS}
        placeholder="Cruise name, route or specific identifier"
        aria-label="Cruise name"
      />

      <div className="flex gap-3">
        <label className="flex-1 text-sm">
          Start date
          <Input
            type="date"
            value={values.start_date}
            onChange={(event) => onChange("start_date", event.target.value)}
            className="mt-1"
          />
        </label>

        <label className="flex-1 text-sm">
          End date
          <Input
            type="date"
            value={values.end_date}
            onChange={(event) => onChange("end_date", event.target.value)}
            className="mt-1"
          />
        </label>
      </div>

      <Textarea
        value={values.itinerary_notes}
        onChange={(event) => onChange("itinerary_notes", event.target.value)}
        maxLength={MAX_ITINERARY_NOTES_CHARS}
        rows={3}
        placeholder="Itinerary notes (optional)"
        aria-label="Itinerary notes"
      />
    </>
  );
}