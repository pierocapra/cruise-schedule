import { useId } from "react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import type { FormValues } from "@/lib/extraction/event-form-values";
import { labelForEventType } from "@/lib/extraction/event-labels";
import {
  EVENT_TYPES,
  MAX_NOTES_CHARS,
  MAX_TITLE_CHARS,
  MAX_VENUE_CHARS,
} from "@/lib/extraction/event-schema";

type EventFormFieldsProps = {
  values: FormValues;
  onChange: <K extends keyof FormValues>(key: K, value: FormValues[K]) => void;
};

// Value/label pairs for the type Select. Base UI uses `items` to show the
// selected item's label in the trigger instead of its raw value.
const EVENT_TYPE_ITEMS = EVENT_TYPES.map((type) => ({
  value: type,
  label: labelForEventType(type),
}));

const fieldClass = "mt-1";
const labelClass = "block text-xs text-muted-foreground";

// The inputs shared by the edit form (EventRow) and the add form.
export function EventFormFields({ values, onChange }: EventFormFieldsProps) {
  const typeLabelId = useId();

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className={labelClass}>
          Date
          <Input
            type="date"
            value={values.event_date}
            onChange={(e) => onChange("event_date", e.target.value)}
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          Start time
          <Input
            type="time"
            value={values.start_time}
            onChange={(e) => onChange("start_time", e.target.value)}
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          End time
          <Input
            type="time"
            value={values.end_time}
            onChange={(e) => onChange("end_time", e.target.value)}
            className={fieldClass}
          />
        </label>
         <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <Checkbox
            checked={values.ends_next_day}
            onCheckedChange={(checked) => onChange("ends_next_day", checked)}
          />
          Ends next day
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className={`${labelClass} sm:col-span-2`}>
          Title
          <Input
            type="text"
            value={values.title}
            onChange={(e) => onChange("title", e.target.value)}
            maxLength={MAX_TITLE_CHARS}
            className={fieldClass}
          />
        </label>
        <div className={labelClass}>
          <span id={typeLabelId}>Type</span>
          <Select
            items={EVENT_TYPE_ITEMS}
            value={values.type}
            onValueChange={(value) => {
              if (value !== null) onChange("type", value);
            }}
          >
            <SelectTrigger
              aria-labelledby={typeLabelId}
              className={`${fieldClass} w-full`}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EVENT_TYPE_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Venue
          <Input
            type="text"
            value={values.venue}
            onChange={(e) => onChange("venue", e.target.value)}
            maxLength={MAX_VENUE_CHARS}
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          Notes
          <Textarea
            value={values.notes}
            onChange={(e) => onChange("notes", e.target.value)}
            maxLength={MAX_NOTES_CHARS}
            rows={2}
            className={fieldClass}
          />
        </label>
      </div>
    </>
  );
}