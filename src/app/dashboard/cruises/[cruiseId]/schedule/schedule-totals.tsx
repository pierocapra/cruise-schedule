import type { ScheduleTotals as Totals } from "@/lib/scheduling/schedule-overview";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

export function ScheduleTotals({ totals }: { totals: Totals }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Stat label="Accepted" value={totals.accepted} />
      <Stat label="Draft" value={totals.draft} />
      <Stat label="Problems" value={totals.problems} />
      <Stat label="Events without crew" value={totals.eventsWithoutCrew} />
    </dl>
  );
}