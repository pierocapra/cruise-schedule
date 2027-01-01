import { notFound } from "next/navigation";

import { FormListLayout } from "@/components/form-list-layout";
import { TextLink } from "@/components/links";
import { requireUser } from "@/lib/auth";
import { pickPreviousCruise } from "@/lib/cruises/previous-cruise";
import { CREW_GROUP_LABELS } from "@/lib/crew/crew-labels";
import { CREW_GROUPS } from "@/lib/crew/crew-schema";

import { AddAllCrewButton } from "./add-all-crew-button";
import { CopyCrewForm } from "./copy-crew-form";
import { OnBoardToggle } from "./on-board-toggle";

import { groupDaysOffByMember } from "@/lib/crew/day-off";
import { DaysOff } from "./days-off";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatDate(isoDate: string): string {
  return dateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

function cruiseLabel(cruise: {
  ship: string | null;
  start_date: string;
  end_date: string;
  archived_at: string | null;
}): string {
  const label = `${cruise.ship ?? "No ship set"} · ${formatDate(cruise.start_date)} – ${formatDate(cruise.end_date)}`;
  return cruise.archived_at ? `${label} (archived)` : label;
}

type CruiseCrewContentProps = {
  params: Promise<{ cruiseId: string }>;
};

export async function CruiseCrewContent({ params }: CruiseCrewContentProps) {
  const { cruiseId } = await params;
  const { supabase } = await requireUser();

  // Four independent reads, run in parallel.
  const [cruisesResult, crewResult, onBoardResult, daysOffResult] = await Promise.all([
    supabase
      .from("cruises")
      .select("id, ship, start_date, end_date, archived_at")
      .order("start_date", { ascending: false }),
    supabase
      .from("crew_members")
      .select("id, name, crew_group, role, deactivated_at")
      .order("name"),
    supabase.from("cruise_crew").select("crew_member_id").eq("cruise_id", cruiseId),
    supabase.from("crew_days_off").select("crew_member_id, day").eq("cruise_id", cruiseId),
  ]);

  const loadError = cruisesResult.error ?? crewResult.error ?? onBoardResult.error;
  if (loadError) {
    return <p className="text-destructive">Could not load the crew: {loadError.message}</p>;
  }

  const cruises = cruisesResult.data ?? [];
  const cruise = cruises.find((candidate) => candidate.id === cruiseId);
  if (!cruise) {
    notFound();
  }

  const onBoardIds = new Set((onBoardResult.data ?? []).map((row) => row.crew_member_id));
  const daysOffByMember = groupDaysOffByMember(daysOffResult.data ?? []);
  const crew = crewResult.data ?? [];
  const activeCrew = crew.filter((member) => member.deactivated_at === null);
  // Added while active, deactivated since: still on board until removed.
  const inactiveOnBoard = crew.filter(
    (member) => member.deactivated_at !== null && onBoardIds.has(member.id),
  );
  const activeOnBoardCount = activeCrew.filter((member) => onBoardIds.has(member.id)).length;

  // Archived cruises are left out of the copy list.
  const otherCruises = cruises.filter(
    (candidate) => candidate.id !== cruiseId && candidate.archived_at === null,
  );
  const copySources = otherCruises.map((candidate) => ({
    value: candidate.id,
    label: cruiseLabel(candidate),
  }));
  // Default to the cruise that ended most recently before this one; if there
  // is none (e.g. this is the earliest), fall back to the newest other cruise.
  const defaultSourceId =
    pickPreviousCruise(otherCruises, cruise)?.id ?? otherCruises[0]?.id;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Crew on board</h1>
        <p className="text-sm text-muted-foreground">{cruiseLabel(cruise)}</p>
        <p className="text-sm">
          On board: {activeOnBoardCount} of {activeCrew.length} active crew
        </p>
      </div>

      <FormListLayout
        form={
          <>
            {activeCrew.length > 0 && (
              <AddAllCrewButton
                cruiseId={cruise.id}
                allOnBoard={activeOnBoardCount === activeCrew.length}
              />
            )}
            {defaultSourceId && (
              <CopyCrewForm
                cruiseId={cruise.id}
                sources={copySources}
                defaultSourceId={defaultSourceId}
              />
            )}
          </>
        }
        list={
          <div className="space-y-6">
            {activeCrew.length === 0 ? (
              <p className="text-muted-foreground">
                No active crew yet. Add people on the{" "}
                <TextLink href="/dashboard/crew">Crew page</TextLink>.
              </p>
            ) : (
              CREW_GROUPS.map((group) => {
                const members = activeCrew.filter((member) => member.crew_group === group);
                if (members.length === 0) return null;

                return (
                  <section key={group} className="space-y-2">
                    <h2 className="text-sm font-medium">{CREW_GROUP_LABELS[group]}</h2>
                    <ul className="divide-y rounded-md border">
                      {members.map((member) => (
                        <li
                          key={member.id}
                          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3"
                        >                          
                        <OnBoardToggle
                            cruiseId={cruise.id}
                            crewMemberId={member.id}
                            onBoard={onBoardIds.has(member.id)}
                            name={member.name}
                            role={member.role}
                          />
                          {onBoardIds.has(member.id) && (
                            <DaysOff
                              cruiseId={cruise.id}
                              crewMemberId={member.id}
                              name={member.name}
                              days={daysOffByMember.get(member.id) ?? []}
                              startDate={cruise.start_date}
                              endDate={cruise.end_date}
                            />
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })
            )}

            {inactiveOnBoard.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-sm font-medium">No longer active</h2>
                <p className="text-xs text-muted-foreground">
                  These people were on board before they were deactivated. Untick to
                  remove them from this cruise.
                </p>
                <ul className="divide-y rounded-md border">
                  {inactiveOnBoard.map((member) => (
                    <li key={member.id} className="p-3">
                      <OnBoardToggle
                        cruiseId={cruise.id}
                        crewMemberId={member.id}
                        onBoard
                        name={member.name}
                        role={member.role}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        }
      />
    </div>
  );
}
