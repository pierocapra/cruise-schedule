import type { CruiseFormValues } from "@/lib/cruises/cruise-form-values";
import {
  MAX_ITINERARY_NOTES_CHARS,
  MAX_SCHEDULING_NOTES_CHARS,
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
        placeholder="Ship name"
        aria-label="Ship name"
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
      <div className="space-y-1">
        <Textarea
          value={values.scheduling_notes}
          onChange={(event) => onChange("scheduling_notes", event.target.value)}
          maxLength={MAX_SCHEDULING_NOTES_CHARS}
          rows={3}
          placeholder="Scheduling notes for this cruise (optional)"
          aria-label="Scheduling notes"
        />
        <p className="text-xs text-muted-foreground">
          Plain words for the AI drafting this cruise&apos;s schedule, e.g. who is
          unavailable for a show or a one-off staffing change. When you mention
          someone, write their full name exactly as it appears on the Crew screen.
          Staffing levels are not checked automatically.
        </p>
      </div>
    </>
  );
}