import type { ScheduleTotals as Totals } from "@/lib/scheduling/schedule-overview";
import { cn } from "@/lib/utils";

/** One compact line: a dot, a word, a number (never colour alone). */
export function ScheduleTotals({ totals }: { totals: Totals }) {
  const items = [
    { label: "Accepted", value: totals.accepted, dot: "bg-emerald-500", alert: false },
    { label: "Draft", value: totals.draft, dot: "bg-zinc-400", alert: false },
    { label: "Problems", value: totals.problems, dot: "bg-red-500", alert: totals.problems > 0 },
    { label: "No crew", value: totals.eventsWithoutCrew, dot: "bg-amber-500", alert: false },
  ];

  return (
    <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", item.dot)} />
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className={cn("font-semibold tabular-nums", item.alert && "text-destructive")}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}