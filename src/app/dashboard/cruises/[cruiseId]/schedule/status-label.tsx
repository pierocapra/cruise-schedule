import type { DayStatus } from "@/lib/scheduling/schedule-overview";
import { cn } from "@/lib/utils";

// Agreed: a dot and a word, always (never colour alone).
const STATUS_STYLES: Record<DayStatus, { label: string; dot: string }> = {
  accepted: { label: "Accepted", dot: "bg-emerald-500" },
  ready: { label: "Ready", dot: "bg-sky-500" },
  draft: { label: "Draft", dot: "bg-zinc-400" },
  problem: { label: "Problem", dot: "bg-red-500" },
  no_crew: { label: "No crew", dot: "bg-amber-500" },
  no_events: { label: "No events", dot: "border border-muted-foreground" },
};

type StatusLabelProps = {
  status: DayStatus;
  /** Replaces the usual word, e.g. "2 drafts"; the dot stays the same. */
  text?: string;
};

export function StatusLabel({ status, text }: StatusLabelProps) {
  const { label, dot } = STATUS_STYLES[status];

  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", dot)} />
      {text ?? label}
    </span>
  );
}