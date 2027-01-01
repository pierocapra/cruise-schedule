"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { describeParseError } from "@/lib/ingest/parse-error-message";
import { parseSource } from "@/lib/ingest/parse-source";
import { preparePastedText } from "@/lib/ingest/prepare-pasted-text";
import { extractEvents } from "@/lib/extraction/extract-events";
import { createGeminiClientFromEnv } from "@/lib/extraction/gemini-client";
import {
  MAX_DAILY_EXTRACTIONS,
  extractionWindowStart,
} from "@/lib/extraction/extraction-limit";
import type { EventKeyFields } from "@/lib/extraction/event-warnings";
import {
  hasGuidance,
  prepareExtractionGuidance,
  type ExtractionGuidance,
} from "@/lib/extraction/extraction-guidance";
import { fetchAllRows } from "@/lib/supabase/fetch-all-rows";

import { AI_NOT_AVAILABLE, isAiAllowed } from "@/lib/ai-access";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function filesPath(cruiseId: string): string {
  return `/dashboard/cruises/${cruiseId}/files`;
}

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

export type ParseSourceFileResult =
  | { ok: true; needsOcr: boolean; warnings: string[]; characters: number }
  | { ok: false; message: string };

type ParseAndSaveResult =
  | { ok: true; text: string | null; needsOcr: boolean; warnings: string[]; characters: number }
  | { ok: false; message: string };

// Download, parse and save one uploaded file's text. Shared by the Parse
// button (until it is removed) and by Extract, which parses on demand.
// The caller has loaded the row through RLS and checked storage_path.
async function parseAndSaveSource(
  supabase: Supabase,
  row: { id: string; file_name: string; storage_path: string },
  logLabel: string,
): Promise<ParseAndSaveResult> {
  // Download the object as the signed-in user (Storage RLS applies).
  const { data: blob, error: downloadError } = await supabase.storage
    .from("source-files")
    .download(row.storage_path);

  if (downloadError || !blob) {
    console.error(`${logLabel}: download failed`, { sourceFileId: row.id, downloadError });
    return {
      ok: false,
      message: "Could not download this file from storage. Please try again.",
    };
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());

  // Both expected error classes are mapped to friendly messages; the
  // technical cause goes to the server log only.
  let parsed: Awaited<ReturnType<typeof parseSource>>;
  try {
    parsed = await parseSource(bytes, row.file_name);
  } catch (error) {
    console.error(`${logLabel}: parse failed`, {
      sourceFileId: row.id,
      error,
      cause: error instanceof Error ? error.cause : undefined,
    });
    return { ok: false, message: describeParseError(error) };
  }

  // A scanned PDF has empty text: store null, not "".
  const text = parsed.text.trim() !== "" ? parsed.text : null;

  const { data: updated, error: updateError } = await supabase
    .from("source_files")
    .update({
      raw_text: text,
      parse_warnings: parsed.warnings,
      needs_ocr: parsed.needsOcr,
      parsed_at: new Date().toISOString(),
    })
    .eq("id", row.id)
    .select("id");

  if (updateError) {
    console.error(`${logLabel}: update failed`, { sourceFileId: row.id, updateError });
    return { ok: false, message: "Could not save the file's text. Please try again." };
  }
  if (!updated || updated.length === 0) {
    // RLS hides rows silently: an update that matches nothing is not an error.
    return { ok: false, message: "File not found." };
  }

  return {
    ok: true,
    text,
    needsOcr: parsed.needsOcr,
    warnings: parsed.warnings,
    characters: parsed.text.length,
  };
}

export async function parseSourceFile(
  sourceFileId: string,
  cruiseId: string,
): Promise<ParseSourceFileResult> {
  // 1. Validate input. A server action argument is untrusted.
  if (typeof sourceFileId !== "string" || !UUID_PATTERN.test(sourceFileId)) {
    return { ok: false, message: "Invalid file id." };
  }
  if (typeof cruiseId !== "string" || !UUID_PATTERN.test(cruiseId)) {
    return { ok: false, message: "Invalid cruise id." };
  }

  // 2. Authenticate. requireUser() handles the redirect for signed-out
  //    users; getUser() re-verifies the session with the auth server
  //    because this action writes.
  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  if (!isAiAllowed(userData.user.email)) {
    return { ok: false, message: AI_NOT_AVAILABLE };
  }

  // 3. Load the row. RLS means another user's id returns null here.
  const { data: row, error: loadError } = await supabase
    .from("source_files")
    .select("id, file_name, file_type, storage_path")
    .eq("id", sourceFileId)
    .maybeSingle();

  if (loadError) {
    console.error("parseSourceFile: load failed", { sourceFileId, loadError });
    return { ok: false, message: "Could not load this file. Please try again." };
  }
  if (!row) {
    return { ok: false, message: "File not found." };
  }
  if (!row.storage_path) {
    return {
      ok: false,
      message: "This item has no uploaded file to parse. Pasted text is stored as-is.",
    };
  }

    // 4–6. Download, parse and save.
  const result = await parseAndSaveSource(
    supabase,
    { id: row.id, file_name: row.file_name, storage_path: row.storage_path },
    "parseSourceFile",
  );
  if (!result.ok) {
    return result;
  }

  revalidatePath(filesPath(cruiseId));

  return {
    ok: true,
    needsOcr: result.needsOcr,
    warnings: result.warnings,
    characters: result.characters,
  };
}

export type CreateTextSourceResult =
  | { ok: true; id: string }
  | { ok: false; message: string };

export async function createTextSource(input: {
  title: string;
  text: string;
  cruiseId: string;
}): Promise<CreateTextSourceResult> {
  if (typeof input?.cruiseId !== "string" || !UUID_PATTERN.test(input.cruiseId)) {
    return { ok: false, message: "Invalid cruise id." };
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  const prepared = preparePastedText(input?.text, input?.title);
  if (!prepared.ok) {
    return prepared;
  }

  const { data, error } = await supabase
    .from("source_files")
    .insert({
      file_name: prepared.title,
      file_type: "text",
      raw_text: prepared.text,
      parsed_at: new Date().toISOString(),
      cruise_id: input.cruiseId,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("createTextSource: insert failed", { error });

    // 23503 = foreign_key_violation: the cruise id doesn't belong to you.
    if (error?.code === "23503") {
      return { ok: false, message: "That cruise could not be found." };
    }

    return { ok: false, message: "Could not save the text. Please try again." };
  }

  revalidatePath(filesPath(input.cruiseId));

  return { ok: true, id: data.id };
}

export type DeleteSourceFileResult =
  | { ok: true }
  | { ok: false; message: string };

export async function deleteSourceFile(
  sourceFileId: string,
  cruiseId: string,
): Promise<DeleteSourceFileResult> {
  if (typeof sourceFileId !== "string" || !UUID_PATTERN.test(sourceFileId)) {
    return { ok: false, message: "Invalid file id." };
  }
  if (typeof cruiseId !== "string" || !UUID_PATTERN.test(cruiseId)) {
    return { ok: false, message: "Invalid cruise id." };
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  const { data: row, error: loadError } = await supabase
    .from("source_files")
    .select("id, storage_path")
    .eq("id", sourceFileId)
    .maybeSingle();

  if (loadError) {
    console.error("deleteSourceFile: load failed", { sourceFileId, loadError });
    return { ok: false, message: "Could not load this file. Please try again." };
  }

  if (!row) {
    // Already deleted (double click, stale tab) or not visible to this user.
    // Either way the requested end state is true; refresh the list.
    revalidatePath(filesPath(cruiseId));
    return { ok: true };
  }

  // Cheap precondition first: a source with events cannot be deleted
  // (the foreign key forbids it). Checking before touching Storage avoids
  // removing the object and then failing on the row.
  const { count, error: countError } = await supabase
    .from("extracted_events")
    .select("id", { count: "exact", head: true })
    .eq("source_file_id", row.id);

  if (countError) {
    console.error("deleteSourceFile: event count failed", {
      sourceFileId,
      countError,
    });
    return { ok: false, message: "Could not delete this file. Please try again." };
  }

  if (count !== null && count > 0) {
    return { ok: false, message: blockedByEventsMessage(count) };
  }

  // Object first, row second: a failure between the two leaves a visible,
  // retryable row instead of an invisible orphaned object.
  if (row.storage_path) {
    const { error: removeError } = await supabase.storage
      .from("source-files")
      .remove([row.storage_path]);

    if (removeError) {
      console.error("deleteSourceFile: storage remove failed", {
        sourceFileId,
        removeError,
      });
      return {
        ok: false,
        message: "Could not delete the stored file. Please try again.",
      };
    }
  }

  const { error: deleteError } = await supabase
    .from("source_files")
    .delete()
    .eq("id", row.id);

  if (deleteError) {
    console.error("deleteSourceFile: row delete failed", {
      sourceFileId,
      deleteError,
    });

    // 23503 = foreign_key_violation: events appeared after the count above.
    if (deleteError.code === "23503") {
      return { ok: false, message: blockedByEventsMessage(null) };
    }

    return { ok: false, message: "Could not delete this file. Please try again." };
  }

  revalidatePath(filesPath(cruiseId));
  return { ok: true };
}

function blockedByEventsMessage(count: number | null): string {
  const subject =
    count === null
      ? "This file now has extracted events"
      : count === 1
        ? "This file has 1 extracted event"
        : `This file has ${count} extracted events`;

  return `${subject}. Delete the events first, then delete the file.`;
}

export type ExtractSourceEventsResult =
  | { ok: true; kept: number; rejected: number }
  // needsDepartmentNames: the button shows a link to Settings.
  | { ok: false; message: string; needsDepartmentNames?: boolean };


type LoadGuidanceResult =
  | { ok: true; guidance: ExtractionGuidance; existingEvents: EventKeyFields[] }
  | { ok: false };

// The guidelines for every cruise and for this one, plus the events the
// cruise already has (only needed when there are guidelines).
async function loadGuidance(supabase: Supabase, cruiseId: string): Promise<LoadGuidanceResult> {
  const [cruiseResult, guidelinesResult] = await Promise.all([
    supabase
      .from("cruises")
      .select("start_date, end_date, extraction_notes")
      .eq("id", cruiseId)
      .maybeSingle(),
    // No row yet is normal: it's created on the first save.
    supabase.from("extraction_guidelines").select("guidelines").maybeSingle(),
  ]);

  const error = cruiseResult.error ?? guidelinesResult.error;
  const cruise = cruiseResult.data;
  if (error || !cruise) {
    console.error("loadGuidance: load failed", { cruiseId, error });
    return { ok: false };
  }

  const guidance: ExtractionGuidance = {
    guidelines: guidelinesResult.data?.guidelines ?? "",
    cruiseNotes: cruise.extraction_notes ?? "",
    cruise: { start_date: cruise.start_date, end_date: cruise.end_date },
  };
  if (!hasGuidance(guidance)) {
    return { ok: true, guidance, existingEvents: [] };
  }

  const eventsResult = await fetchAllRows((from, to) =>
    supabase
      .from("extracted_events")
      .select("event_date, start_time, title, source_files!inner(cruise_id)")
      .eq("source_files.cruise_id", cruiseId)
      .order("id")
      .range(from, to),
  );
  if (!eventsResult.ok) {
    console.error("loadGuidance: events failed", { cruiseId, error: eventsResult.error });
    return { ok: false };
  }

  const existingEvents = eventsResult.rows.map((row) => ({
    event_date: row.event_date,
    start_time: row.start_time,
    title: row.title ?? "",
  }));
  return { ok: true, guidance, existingEvents };
}

const SCANNED_PDF_MESSAGE =
  "This PDF looks like a scanned image, so its text can't be read. Try a spreadsheet version, or copy the text and use Paste text instead.";

/**
 * Extract events: one click for the manager. Parses an uploaded file first
 * if needed, then asks the AI for this account's departments' events.
 */
export async function extractSourceEvents(
  sourceFileId: string,
  cruiseId: string,
): Promise<ExtractSourceEventsResult> {
  if (typeof sourceFileId !== "string" || !UUID_PATTERN.test(sourceFileId)) {
    return { ok: false, message: "Invalid file id." };
  }
  if (typeof cruiseId !== "string" || !UUID_PATTERN.test(cruiseId)) {
    return { ok: false, message: "Invalid cruise id." };
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  const { data: source, error: loadError } = await supabase
    .from("source_files")
    .select("id, cruise_id, file_name, storage_path, raw_text, parsed_at, needs_ocr")    
    .eq("id", sourceFileId)
    .maybeSingle();

  if (loadError) {
    console.error("extractSourceEvents: load failed", { sourceFileId, loadError });
    return { ok: false, message: "Could not load this file. Please try again." };
  }

  if (!source) {
    return { ok: false, message: "That file could not be found." };
  }

  // 1. Already extracted: re-extraction is blocked until its events are deleted.
  const { count: existingEventCount, error: countError } = await supabase
    .from("extracted_events")
    .select("id", { count: "exact", head: true })
    .eq("source_file_id", source.id);

  if (countError) {
    console.error("extractSourceEvents: event count failed", {
      sourceFileId,
      countError,
    });
    return { ok: false, message: "Could not check for existing events. Please try again." };
  }

  if (existingEventCount !== null && existingEventCount > 0) {
    return {
      ok: false,
      message:
        "This file already has extracted events. Delete them before extracting again.",
    };
  }

  // 2. The account's department names: without them the AI can't tell which
  //    rows are this department's.
  const { data: nameRows, error: namesError } = await supabase
    .from("department_names")
    .select("name")
    .order("created_at");

  if (namesError) {
    console.error("extractSourceEvents: department names failed", { namesError });
    return { ok: false, message: "Could not load your department names. Please try again." };
  }

  const departmentNames = (nameRows ?? []).map((row) => row.name);
  if (departmentNames.length === 0) {
    return {
      ok: false,
      message: "Add your department names in Settings before extracting.",
      needsDepartmentNames: true,
    };
  }

  // 3. The file's text: parse it now if this upload hasn't been read yet.
  //    Pasted text is stored already parsed.
  let rawText = source.raw_text;
  let needsOcr = source.needs_ocr;

  if (!source.parsed_at) {
    if (!source.storage_path) {
      return { ok: false, message: "This item has no text to extract events from." };
    }

    const parsed = await parseAndSaveSource(
      supabase,
      { id: source.id, file_name: source.file_name, storage_path: source.storage_path },
      "extractSourceEvents",
    );
    if (!parsed.ok) {
      return parsed;
    }

    // The file is now read either way, so its status on the page changes.
    revalidatePath(filesPath(cruiseId));
    rawText = parsed.text;
    needsOcr = parsed.needsOcr;
  }

  if (needsOcr) {
    return { ok: false, message: SCANNED_PDF_MESSAGE };
  }

  if (!rawText) {
    return { ok: false, message: "No text was found in this file." };
  }

  // 4. The manager's guidelines. Stop if they can't be read: extracting
  //    without them would quietly give the wrong result.
  const guidanceResult = await loadGuidance(supabase, source.cruise_id);
  if (!guidanceResult.ok) {
    return { ok: false, message: "Could not load your extraction guidelines. Please try again." };
  }
  
  // 5. The daily AI limit: checked only now, so a file that can't be read
  //    never uses up an extraction.
  const since = extractionWindowStart();
  const { count: recentCallCount, error: recentCallError } = await supabase
    .from("ai_extraction_calls")
    .select("id", { count: "exact", head: true })
    .gte("created_at", since);

  if (recentCallError) {
    console.error("extractSourceEvents: rate limit check failed", {
      sourceFileId,
      recentCallError,
    });
    return { ok: false, message: "Could not check your extraction limit. Please try again." };
  }

  if (recentCallCount !== null && recentCallCount >= MAX_DAILY_EXTRACTIONS) {
    return {
      ok: false,
      message: `You've reached the limit of ${MAX_DAILY_EXTRACTIONS} AI uses per day. Try again later.`,
    };
  }

  const { error: logError } = await supabase.from("ai_extraction_calls").insert({});

  if (logError) {
    console.error("extractSourceEvents: call log insert failed", {
      sourceFileId,
      logError,
    });
    return { ok: false, message: "Could not record this extraction attempt." };
  }

  const client = createGeminiClientFromEnv();
  const result = await extractEvents({
    rawText,
    departmentNames,
    client,
    guidance: guidanceResult.guidance,
    existingEvents: guidanceResult.existingEvents,
  });

  if (!result.ok) {
    return { ok: false, message: result.message };
  }

  if (result.events.length > 0) {
    const { error: insertError } = await supabase.from("extracted_events").insert(
      result.events.map((event) => ({
        source_file_id: source.id,
        event_date: event.event_date,
        start_time: event.start_time,
        end_time: event.end_time,
        ends_next_day: event.ends_next_day,
        venue: event.venue,
        type: event.type,
        title: event.title,
        department: event.department,
        notes: event.notes,
        source_snippet: event.source_snippet,
      })),
    );

    if (insertError) {
      console.error("extractSourceEvents: events insert failed", {
        sourceFileId,
        insertError,
      });
      return {
        ok: false,
        message: "Extraction succeeded but saving the events failed.",
      };
    }
  }

  revalidatePath(filesPath(cruiseId));
  return { ok: true, kept: result.events.length, rejected: result.rejected.length };
}

export type FileEventSummary = { total: number; reviewed: number };

export type GetFileEventSummaryResult =
  | { ok: true; summary: FileEventSummary }
  | { ok: false; message: string };

export async function getFileEventSummary(
  sourceFileId: string,
): Promise<GetFileEventSummaryResult> {
  if (typeof sourceFileId !== "string" || !UUID_PATTERN.test(sourceFileId)) {
    return { ok: false, message: "Invalid file id." };
  }

  // Read-only: no auth.getUser() re-check, since nothing here writes.
  const { supabase } = await requireUser();

  const { count: total, error: totalError } = await supabase
    .from("extracted_events")
    .select("id", { count: "exact", head: true })
    .eq("source_file_id", sourceFileId);

  if (totalError) {
    console.error("getFileEventSummary: total count failed", {
      sourceFileId,
      totalError,
    });
    return { ok: false, message: "Could not check this file's events. Please try again." };
  }

  const { count: reviewed, error: reviewedError } = await supabase
    .from("extracted_events")
    .select("id", { count: "exact", head: true })
    .eq("source_file_id", sourceFileId)
    .eq("reviewed", true);

  if (reviewedError) {
    console.error("getFileEventSummary: reviewed count failed", {
      sourceFileId,
      reviewedError,
    });
    return { ok: false, message: "Could not check this file's events. Please try again." };
  }

  return { ok: true, summary: { total: total ?? 0, reviewed: reviewed ?? 0 } };
}

export type DeleteFileEventsResult =
  | { ok: true; deleted: number }
  | { ok: false; message: string };

export async function deleteFileEvents(
  sourceFileId: string,
  cruiseId: string,
): Promise<DeleteFileEventsResult> {
  if (typeof sourceFileId !== "string" || !UUID_PATTERN.test(sourceFileId)) {
    return { ok: false, message: "Invalid file id." };
  }
  if (typeof cruiseId !== "string" || !UUID_PATTERN.test(cruiseId)) {
    return { ok: false, message: "Invalid cruise id." };
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

    // Decision 6: events with assignments can't be deleted. Assignments reach
  // the file through their event, so the count joins through the FK
  // (!inner keeps only assignments whose event matches the filter).
  const { count: assignmentCount, error: countError } = await supabase
    .from("assignments")
    .select("id, extracted_events!inner(source_file_id)", {
      count: "exact",
      head: true,
    })
    .eq("extracted_events.source_file_id", sourceFileId);

  if (countError) {
    console.error("deleteFileEvents: assignment count failed", {
      sourceFileId,
      countError,
    });
    return { ok: false, message: "Could not delete these events. Please try again." };
  }

  if (assignmentCount !== null && assignmentCount > 0) {
    return { ok: false, message: blockedByAssignmentsMessage(assignmentCount) };
  }

  const { data: deleted, error: deleteError } = await supabase
    .from("extracted_events")
    .delete()
    .eq("source_file_id", sourceFileId)
    .select("id");

  // 23503 = foreign_key_violation: assignments appeared after the count.
  if (deleteError?.code === "23503") {
    return { ok: false, message: blockedByAssignmentsMessage(null) };
  }

  if (deleteError) {
    console.error("deleteFileEvents: delete failed", { sourceFileId, deleteError });
    return { ok: false, message: "Could not delete these events. Please try again." };
  }

  revalidatePath(filesPath(cruiseId));
  return { ok: true, deleted: deleted?.length ?? 0 };
}

function blockedByAssignmentsMessage(count: number | null): string {
  const subject =
    count === null
      ? "Some of these events now have crew assigned"
      : count === 1
        ? "1 crew assignment uses an event from this file"
        : `${count} crew assignments use events from this file`;

  return `${subject}. Remove the assignments before deleting the events.`;
}

export type SaveExtractionNotesResult = { ok: true } | { ok: false; message: string };

/** Saves one cruise's extraction notes. Blank is saved as null. */
export async function saveExtractionNotes(
  cruiseId: string,
  text: string,
): Promise<SaveExtractionNotesResult> {
  if (typeof cruiseId !== "string" || !UUID_PATTERN.test(cruiseId)) {
    return { ok: false, message: "Invalid cruise id." };
  }

  const prepared = prepareExtractionGuidance(text);
  if (!prepared.ok) {
    return prepared;
  }

  const { supabase } = await requireUser();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, message: "Your session has expired. Please sign in again." };
  }

  const { data: updated, error: updateError } = await supabase
    .from("cruises")
    .update({ extraction_notes: prepared.text || null })
    .eq("id", cruiseId)
    .select("id");

  if (updateError) {
    console.error("saveExtractionNotes: update failed", { cruiseId, updateError });
    return { ok: false, message: "Could not save the notes. Please try again." };
  }

  // RLS hides other accounts' cruises: an update that matches nothing.
  if (!updated || updated.length === 0) {
    return { ok: false, message: "That cruise could not be found." };
  }

  revalidatePath(filesPath(cruiseId));
  return { ok: true };
}