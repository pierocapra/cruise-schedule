"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatShortDay } from "@/lib/day-format";

type DaySelectProps = {
  cruiseId: string;
  days: string[];
  /** A date, or "all" for the whole cruise. */
  current: string;
};

/** Choosing a day changes ?day=, so refresh and Back keep the choice. */
export function DaySelect({ cruiseId, days, current }: DaySelectProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const items = [
    { value: "all", label: "Whole cruise" },
    ...days.map((day, index) => ({
      value: day,
      label: `Day ${index + 1} · ${formatShortDay(day)}`,
    })),
  ];

  function handleChange(next: string | null) {
    if (next === null || next === current) return;
    startTransition(() => {
      router.push(`/dashboard/cruises/${cruiseId}/outputs?day=${next}`);
    });
  }

  return (
    <Select items={items} value={current} onValueChange={handleChange} disabled={isPending}>
      <SelectTrigger aria-label="Day to send" className="min-w-48">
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
  );
}