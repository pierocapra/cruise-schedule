import { TextLink } from "@/components/links";
import { requireUser } from "@/lib/auth";
import { MANUAL_FILE_TYPE } from "@/lib/extraction/manual-source";

import { DeleteButton } from "./delete-button";
import { DeleteEventsButton } from "./delete-events-button";
import { ExtractButton } from "./extract-button";

const { supabase, user } = await requireUser();

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

// One status per file, in the manager's terms: what has happened, or what
// is needed next. canExtract decides whether the Extract button appears.
type FileStatus =
  | { kind: "extracted"; eventCount: number; cruiseId: string }
  | { kind: "unreadable" }
  | { kind: "needs_department_names" }
  | { kind: "ready" };

function fileStatus(
  eventCount: number,
  needsOcr: boolean,
  hasDepartmentNames: boolean,
  cruiseId: string,
): FileStatus {
  if (eventCount > 0) return { kind: "extracted", eventCount, cruiseId };
  if (needsOcr) return { kind: "unreadable" };
  if (!hasDepartmentNames) return { kind: "needs_department_names" };
  return { kind: "ready" };
}

function StatusLine({ status }: { status: FileStatus }) {
  switch (status.kind) {
    case "extracted":
      return (
        <p className="text-xs text-success">
          Extracted: {status.eventCount} event{status.eventCount === 1 ? "" : "s"}
          {" · "}
          <TextLink href={`/dashboard/cruises/${status.cruiseId}/review`}>Review</TextLink>
        </p>
      );
    case "unreadable":
      return (
        <p className="text-xs text-warning">
          Can&apos;t be read (scanned PDF). Try a spreadsheet version, or paste the
          text instead.
        </p>
      );
    case "needs_department_names":
      return (
        <p className="text-xs text-warning">
          Add your department names in{" "}
          <TextLink href="/dashboard/settings">Settings</TextLink> to extract.
        </p>
      );
    case "ready":
      return <p className="text-xs text-muted-foreground">Ready to extract</p>;
  }
}

type FilesContentProps = {
  cruiseId: string;
};

export async function FilesContent({ cruiseId }: FilesContentProps) {
  const { supabase } = await requireUser();

  const [filesResult, namesResult] = await Promise.all([
    supabase
      .from("source_files")
      .select("id, file_name, file_type, created_at, needs_ocr, parse_warnings")
      .eq("cruise_id", cruiseId)
      .neq("file_type", MANUAL_FILE_TYPE)
      .order("created_at", { ascending: false }),
    supabase.from("department_names").select("id", { count: "exact", head: true }),
  ]);

  const { data, error } = filesResult;

  if (error) {
    return <p className="text-destructive">Could not load files: {error.message}</p>;
  }

  if (!data || data.length === 0) {
    return <p className="text-muted-foreground">No files uploaded yet.</p>;
  }

  if (namesResult.error) {
    // Not fatal: assume names exist, so Extract stays available and the
    // action itself refuses if they don't.
    console.error("FilesContent: department names count failed", {
      error: namesResult.error,
    });
  }
  const hasDepartmentNames = namesResult.error ? true : (namesResult.count ?? 0) > 0;

  // One query for every file's events, rather than one query per file.
  const fileIds = data.map((file) => file.id);
  const eventCounts = new Map<string, number>();

  const { data: eventRows, error: eventsError } = await supabase
    .from("extracted_events")
    .select("source_file_id")
    .in("source_file_id", fileIds);

  if (eventsError) {
    console.error("FilesContent: event lookup failed", { eventsError });
    // Not fatal: the list still renders, with every file shown as not yet
    // extracted until the next load.
  } else {
    for (const row of eventRows ?? []) {
      eventCounts.set(row.source_file_id, (eventCounts.get(row.source_file_id) ?? 0) + 1);
    }
  }

  return (
    <ul className="divide-y rounded-md border">
      {data.map((file) => {
        const eventCount = eventCounts.get(file.id) ?? 0;
        const status = fileStatus(eventCount, file.needs_ocr, hasDepartmentNames, cruiseId);
        const warnings: string[] = file.parse_warnings ?? [];

        return (
          <li key={file.id} className="space-y-2 p-3">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium break-words">{file.file_name}</p>
                <p className="text-xs text-muted-foreground">
                  {file.file_type} ·{" "}
                  {dateFormat.format(new Date(file.created_at))} UTC
                </p>
                <StatusLine status={status} />
              </div>

              <div className="flex max-w-64 shrink-0 flex-col items-end gap-2 text-right">
                {status.kind === "ready" && (
                  <ExtractButton
                    sourceFileId={file.id}
                    cruiseId={cruiseId}
                    isDemo={user.isDemo}
                  />
                )}
                {status.kind === "extracted" ? (
                  <DeleteEventsButton sourceFileId={file.id} cruiseId={cruiseId} />
                ) : (
                  <DeleteButton
                    sourceFileId={file.id}
                    cruiseId={cruiseId}
                    fileName={file.file_name}
                  />
                )}
              </div>
            </div>

            {warnings.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-muted-foreground">
                {warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}