import Link from "next/link";

import { formatDayMonth } from "@/lib/day-format";

type WeekNavProps = {
  cruiseId: string;
  weekIndex: number;
  weekCount: number;
  firstDay: string;
  lastDay: string;
};

const arrowClass = "rounded-md border px-2 py-0.5 text-sm";

export function WeekNav({ cruiseId, weekIndex, weekCount, firstDay, lastDay }: WeekNavProps) {
  const href = (index: number) => `/dashboard/cruises/${cruiseId}/schedule?week=${index + 1}`;

  return (
    <nav aria-label="Weeks" className="flex items-center gap-2">
      {weekIndex > 0 ? (
        <Link
          href={href(weekIndex - 1)}
          scroll={false}
          aria-label="Previous week"
          className={`${arrowClass} hover:bg-muted`}
        >
          ‹
        </Link>
      ) : (
        <span aria-hidden="true" className={`${arrowClass} text-muted-foreground opacity-50`}>
          ‹
        </span>
      )}

      <p className="text-sm font-medium">
        Week {weekIndex + 1} of {weekCount}
        <span className="font-normal text-muted-foreground">
          {" "}
          · {formatDayMonth(firstDay)} – {formatDayMonth(lastDay)}
        </span>
      </p>

      {weekIndex < weekCount - 1 ? (
        <Link
          href={href(weekIndex + 1)}
          scroll={false}
          aria-label="Next week"
          className={`${arrowClass} hover:bg-muted`}
        >
          ›
        </Link>
      ) : (
        <span aria-hidden="true" className={`${arrowClass} text-muted-foreground opacity-50`}>
          ›
        </span>
      )}
    </nav>
  );
}