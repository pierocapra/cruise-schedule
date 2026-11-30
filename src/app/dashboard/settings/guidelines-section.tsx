import { requireUser } from "@/lib/auth";

import { GuidelinesForm } from "./guidelines-form";

import { readRotationHistoryCruises } from "@/lib/scheduling/rotation-history";

import { RotationHistoryForm } from "./rotation-history-form";

export async function GuidelinesSection() {
  const { supabase } = await requireUser();

  // No row yet is normal: it's created on the first save.
  const { data, error } = await supabase
    .from("scheduling_guidelines")
    .select("guidelines, updated_at, rotation_history_cruises")
    .maybeSingle();

  if (error) {
    console.error("GuidelinesSection: load failed", { error });
    return <p className="text-sm text-destructive">Could not load your guidelines.</p>;
  }

  return (
    <div className="space-y-6">
      <GuidelinesForm initialText={data?.guidelines ?? ""} savedAt={data?.updated_at ?? null} />  {/* existing, unchanged */}
      <RotationHistoryForm
        initialValue={readRotationHistoryCruises(data?.rotation_history_cruises)}
      />
    </div>
  );
}