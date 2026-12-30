import Link from "next/link";

import { formatShortDay } from "@/lib/day-format";
import { DAYS_PER_PAGE, type DaySummary } from "@/lib/scheduling/schedule-overview";
import { cn } from "@/lib/utils";

import { StatusLabel } from "../cruises/[cruiseId]/schedule/status-label";

type CruiseStripProps = {
  cruiseId: string;
  days: DaySummary[];
  today: string;
};

/** The whole cruise at a glance: one box per day, linking to its week on Schedule. */
export function CruiseStrip({ cruiseId, days, today }: CruiseStripProps) {
  return (
    <section aria-labelledby="whole-cruise" className="space-y-2">
      <h2 id="whole-cruise" className="font-medium">
        Whole cruise
      </h2>
      <ol className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-7">
        {days.map((day, index) => {
          const isToday = day.date === today;
          const week = Math.floor(index / DAYS_PER_PAGE) + 1;

          return (
            <li key={day.date}>
              <Link
                href={`/dashboard/cruises/${cruiseId}/schedule?week=${week}`}
                aria-current={isToday ? "date" : undefined}
                className={cn(
                  "block h-full space-y-1 rounded-lg border bg-card p-2 transition-colors hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isToday && "border-primary ring-1 ring-primary",
                  day.date < today && "opacity-60",
                )}
              >
                <span className="block text-[11px] text-muted-foreground">
                  Day {index + 1}
                  {isToday && <span className="font-medium text-primary"> · Today</span>}
                </span>
                <span className="block text-sm font-medium">{formatShortDay(day.date)}</span>
                <StatusLabel status={day.status} />
                {day.events.length > 0 && (
                  <span className="block text-[11px] text-muted-foreground">
                    {day.events.length} {day.events.length === 1 ? "event" : "events"}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}