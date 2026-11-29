import { requireUser } from "@/lib/auth";

import { GuidelinesForm } from "./guidelines-form";

export async function GuidelinesSection() {
  const { supabase } = await requireUser();

  // No row yet is normal: it's created on the first save.
  const { data, error } = await supabase
    .from("scheduling_guidelines")
    .select("guidelines, updated_at")
    .maybeSingle();

  if (error) {
    console.error("GuidelinesSection: load failed", { error });
    return <p className="text-sm text-destructive">Could not load your guidelines.</p>;
  }

  return (
    <GuidelinesForm
      initialText={data?.guidelines ?? ""}
      savedAt={data?.updated_at ?? null}
    />
  );
}