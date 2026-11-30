import Link from "next/link";

import { formatDayMonth } from "./day-format";

type WeekNavProps = {
  cruiseId: string;
  weekIndex: number;
  weekCount: number;
  firstDay: string;
  lastDay: string;
};

const arrowClass = "rounded-md border px-3 py-1.5 text-sm";

export function WeekNav({ cruiseId, weekIndex, weekCount, firstDay, lastDay }: WeekNavProps) {
  const href = (index: number) => `/dashboard/cruises/${cruiseId}/schedule?week=${index + 1}`;

  return (
    <nav aria-label="Weeks" className="flex items-center gap-3">
      {weekIndex > 0 ? (
        <Link href={href(weekIndex - 1)} scroll={false} className={`${arrowClass} hover:bg-muted`}>
          ← Previous
        </Link>
      ) : (
        <span className={`${arrowClass} text-muted-foreground opacity-50`}>← Previous</span>
      )}

      <p className="text-sm">
        Week {weekIndex + 1} of {weekCount} · {formatDayMonth(firstDay)} – {formatDayMonth(lastDay)}
      </p>

      {weekIndex < weekCount - 1 ? (
        <Link href={href(weekIndex + 1)} scroll={false} className={`${arrowClass} hover:bg-muted`}>
          Next →
        </Link>
      ) : (
        <span className={`${arrowClass} text-muted-foreground opacity-50`}>Next →</span>
      )}
    </nav>
  );
}