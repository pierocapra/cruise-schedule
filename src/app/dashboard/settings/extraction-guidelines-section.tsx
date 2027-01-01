import { ExtractionGuidanceForm } from "@/components/extraction-guidance-form";
import { requireUser } from "@/lib/auth";

import { saveExtractionGuidelines } from "./actions";

export async function ExtractionGuidelinesSection() {
  const { supabase } = await requireUser();

  // No row yet is normal: it's created on the first save.
  const { data, error } = await supabase
    .from("extraction_guidelines")
    .select("guidelines")
    .maybeSingle();

  if (error) {
    console.error("ExtractionGuidelinesSection: load failed", { error });
    return (
      <p className="text-sm text-destructive">Could not load your extraction guidelines.</p>
    );
  }

  return (
    <ExtractionGuidanceForm
      label="For every cruise"
      placeholder='e.g. Add an event every Thursday at 4pm called "Entertainment team meeting".'
      help="Used each time you click Extract with AI, on any cruise. Ask for events to add or to leave out, in plain words, one request per line. Added events show up on Review for you to check. For something that applies to one cruise only, use the box on its Sources page."
      initialText={data?.guidelines ?? ""}
      save={saveExtractionGuidelines}
    />
  );
}