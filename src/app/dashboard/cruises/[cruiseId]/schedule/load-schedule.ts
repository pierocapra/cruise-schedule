import type { requireUser } from "@/lib/auth";
import { groupDaysOffByMember } from "@/lib/crew/day-off";
import type {
  OverviewAssignment,
  OverviewEvent,
} from "@/lib/scheduling/schedule-overview";
import {
  validateAssignments,
  type AssignmentIssue,
  type ValidatableAssignment,
} from "@/lib/scheduling/validate-assignments";
import { fetchAllRows } from "@/lib/supabase/fetch-all-rows";

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

export type ScheduleEvent = OverviewEvent & {
  reviewed: boolean;
  venue: string | null;
  notes: string | null;
};

export type ScheduleAssignment = OverviewAssignment & {
  crew_member_id: string;
  call_offset_minutes: number;
};

export type ScheduleCrewMember = {
  id: string;
  name: string;
  role: string | null;
  crew_group: string;
  deactivated_at: string | null;
};

export type ScheduleData = {
  cruise: {
    id: string;
    ship: string | null;
    start_date: string;
    end_date: string;
    scheduling_notes: string | null;
  };
  events: ScheduleEvent[];
  assignments: ScheduleAssignment[];
  /** The whole roster (deactivated people too), for names. */
  crew: ScheduleCrewMember[];
  /** Crew members on board this cruise. */
  onBoardIds: ReadonlySet<string>;
  /** Days off by crew member, as groupDaysOffByMember returns them. */
  daysOff: ReturnType<typeof groupDaysOffByMember>;
  issues: AssignmentIssue[];
};

export type LoadScheduleResult =
  | { status: "ok"; data: ScheduleData }
  | { status: "not_found" }
  | { status: "error"; error: unknown };

/**
 * Everything the schedule screens need for one cruise, with the validator
 * already run. Shared by the page and (10b) Accept day, so both see the
 * same issues. Events and assignments are paged past the 1000-row cap.
 */
export async function loadSchedule(
  supabase: Supabase,
  cruiseId: string,
): Promise<LoadScheduleResult> {
  // 1. Independent reads in parallel. Assignments reach the cruise through
  //    event -> source file, so they don't need the source ids first.
  const [
    cruiseResult,
    sourcesResult,
    crewResult,
    onBoardResult,
    daysOffResult,
    assignmentsResult,
  ] = await Promise.all([
    supabase
      .from("cruises")
      .select("id, ship, start_date, end_date, scheduling_notes")
      .eq("id", cruiseId)
      .maybeSingle(),
    supabase.from("source_files").select("id").eq("cruise_id", cruiseId),
    supabase.from("crew_members").select("id, name, role, crew_group, deactivated_at"),
    supabase.from("cruise_crew").select("crew_member_id").eq("cruise_id", cruiseId),
    supabase.from("crew_days_off").select("crew_member_id, day").eq("cruise_id", cruiseId),
    fetchAllRows((from, to) =>
      supabase
        .from("assignments")
        .select(
          "id, event_id, crew_member_id, call_offset_minutes, status, extracted_events!inner(source_files!inner(cruise_id))",
        )
        .eq("extracted_events.source_files.cruise_id", cruiseId)
        .order("id")
        .range(from, to),
    ),
  ]);

  const loadError =
    cruiseResult.error ??
    sourcesResult.error ??
    crewResult.error ??
    onBoardResult.error ??
    daysOffResult.error ??
    (assignmentsResult.ok ? null : assignmentsResult.error);

  if (loadError) {
    return { status: "error", error: loadError };
  }

  const cruise = cruiseResult.data;
  if (!cruise) {
    return { status: "not_found" };
  }

  // 2. Events, through the cruise's sources (events have no cruise_id).
  const sourceIds = (sourcesResult.data ?? []).map((source) => source.id);

  const eventsResult =
    sourceIds.length === 0
      ? { ok: true as const, rows: [] }
      : await fetchAllRows((from, to) =>
          supabase
            .from("extracted_events")
            .select(
              "id, title, event_date, start_time, end_time, ends_next_day, venue, notes, reviewed, crew_ready_at",
            )
            .in("source_file_id", sourceIds)
            .order("id")
            .range(from, to),
        );

  if (!eventsResult.ok) {
    return { status: "error", error: eventsResult.error };
  }

  // 3. Map rows to plain shapes (dropping the join columns).
  const events: ScheduleEvent[] = eventsResult.rows.map((row) => ({
    id: row.id,
    title: row.title ?? "Untitled event",
    event_date: row.event_date,
    start_time: row.start_time,
    end_time: row.end_time,
    ends_next_day: row.ends_next_day,
    venue: row.venue,
    notes: row.notes,
    reviewed: row.reviewed,
    crew_ready_at: row.crew_ready_at,
  }));

  const assignments: ScheduleAssignment[] = assignmentsResult.ok
    ? assignmentsResult.rows.map((row) => ({
        id: row.id,
        event_id: row.event_id,
        crew_member_id: row.crew_member_id,
        call_offset_minutes: row.call_offset_minutes,
        // The database only allows these two; anything else is treated as a draft.
        status: row.status === "accepted" ? "accepted" : "draft",
      }))
    : [];

    const crew: ScheduleCrewMember[] = (crewResult.data ?? []).map((member) => ({
    id: member.id,
    name: member.name,
    role: member.role,
    crew_group: member.crew_group,
    deactivated_at: member.deactivated_at,
  }));

  // 4. The validator needs each assignment's event times and reviewed flag.
  const eventById = new Map(events.map((event) => [event.id, event]));
  const validatable: ValidatableAssignment[] = [];
  for (const assignment of assignments) {
    const event = eventById.get(assignment.event_id);
    if (!event) continue;
    validatable.push({
      id: assignment.id,
      crew_member_id: assignment.crew_member_id,
      call_offset_minutes: assignment.call_offset_minutes,
      event,
    });
  }

  const onBoardIds = new Set((onBoardResult.data ?? []).map((row) => row.crew_member_id));
  const daysOff = groupDaysOffByMember(daysOffResult.data ?? []);

  const issues = validateAssignments(validatable, { onBoardIds, daysOff });

  return {
    status: "ok",
    data: { cruise, events, assignments, crew, onBoardIds, daysOff, issues },
  };
}