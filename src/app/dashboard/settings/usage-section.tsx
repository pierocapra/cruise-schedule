import { requireUser } from "@/lib/auth";
import {
  MAX_DAILY_EXTRACTIONS,
  extractionWindowStart,
} from "@/lib/extraction/extraction-limit";

export async function UsageSection() {
  const { supabase } = await requireUser();
  const since = extractionWindowStart();

  // One count per kind: the daily limit counts them together.
  const countKind = (kind: "extraction" | "schedule_draft") =>
    supabase
      .from("ai_extraction_calls")
      .select("id", { count: "exact", head: true })
      .eq("kind", kind)
      .gte("created_at", since);

  const [extractions, drafts] = await Promise.all([
    countKind("extraction"),
    countKind("schedule_draft"),
  ]);

  const error = extractions.error ?? drafts.error;
  if (error) {
    console.error("UsageSection: usage count failed", { error });
    return <p className="text-sm text-destructive">Could not load your usage.</p>;
  }

  const extractionCount = extractions.count ?? 0;
  const draftCount = drafts.count ?? 0;
  const used = extractionCount + draftCount;
  const remaining = Math.max(0, MAX_DAILY_EXTRACTIONS - used);

  return (
    <div className="space-y-1 text-sm">
      <p>
        {used} of {MAX_DAILY_EXTRACTIONS} AI uses in the last 24 hours ({remaining} left).
      </p>
      <p className="text-xs text-muted-foreground">
        {extractionCount} extracting events · {draftCount} drafting schedules
      </p>
      <p className="text-xs text-muted-foreground">
        Each click on Extract with AI or Draft with AI counts as one use, even if
        nothing comes back. Both share the same daily limit.
      </p>
    </div>
  );
}