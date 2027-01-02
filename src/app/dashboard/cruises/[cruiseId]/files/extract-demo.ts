import { revalidatePath } from "next/cache";

import type { requireUser } from "@/lib/auth";
import { savedExtraction } from "@/lib/demo/saved-answers";

import type { ExtractSourceEventsResult } from "./actions";

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

const FAILURE = "Could not extract the events. Please try again.";

/**
 * Extract in the demo: saves the prepared answer, with no AI call and nothing
 * counted against the daily limit. Called by extractSourceEvents, which has
 * already checked the ids and the session. Not an action itself: this file
 * has no "use server", so the browser can't call it.
 */
export async function extractDemoEvents(
  supabase: Supabase,
  sourceFileId: string,
  cruiseId: string,
): Promise<ExtractSourceEventsResult> {
  const [sourceResult, countResult] = await Promise.all([
    supabase
      .from("source_files")
      .select("id, file_name, parsed_at")
      .eq("id", sourceFileId)
      .maybeSingle(),
    supabase
      .from("extracted_events")
      .select("id", { count: "exact", head: true })
      .eq("source_file_id", sourceFileId),
  ]);

  const loadError = sourceResult.error ?? countResult.error;
  if (loadError) {
    console.error("extractDemoEvents: load failed", { sourceFileId, loadError });
    return { ok: false, message: FAILURE };
  }

  const source = sourceResult.data;
  if (!source) {
    return { ok: false, message: "That file could not be found." };
  }
  if ((countResult.count ?? 0) > 0) {
    return {
      ok: false,
      message: "This file already has extracted events. Delete them before extracting again.",
    };
  }

  const events = savedExtraction(source);
  if (!events) {
    return { ok: false, message: "The demo has no saved answer for this file." };
  }

  // reviewed is left to its default (false): the visitor reviews them, as with live AI.
  const { error: insertError } = await supabase
    .from("extracted_events")
    .insert(events.map((event) => ({ ...event, source_file_id: source.id })));

  if (insertError) {
    console.error("extractDemoEvents: insert failed", { sourceFileId, insertError });
    return { ok: false, message: FAILURE };
  }

  revalidatePath(`/dashboard/cruises/${cruiseId}/files`);
  return { ok: true, kept: events.length, rejected: 0 };
}