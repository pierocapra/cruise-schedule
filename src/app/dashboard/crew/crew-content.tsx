import { requireUser } from "@/lib/auth";
import { CREW_GROUP_LABELS } from "@/lib/crew/crew-labels";
import { CREW_GROUPS } from "@/lib/crew/crew-schema";

import { ActiveToggleButton } from "./active-toggle-button";
import { CrewMemberRow } from "./crew-member-row";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export async function CrewContent() {
  const { supabase } = await requireUser();

  const { data, error } = await supabase
    .from("crew_members")
    .select("id, name, crew_group, role, contact, deactivated_at")
    .order("name");

  if (error) {
    return <p className="text-destructive">Could not load crew: {error.message}</p>;
  }

  const crew = data ?? [];

  if (crew.length === 0) {
    return <p className="text-muted-foreground">No crew yet.</p>;
  }

  const active = crew.filter((member) => member.deactivated_at === null);
  const inactive = crew.filter((member) => member.deactivated_at !== null);

  return (
    <div className="space-y-6">
      {active.length === 0 ? (
        <p className="text-muted-foreground">No active crew.</p>
      ) : (
        CREW_GROUPS.map((group) => {
          const members = active.filter((member) => member.crew_group === group);
          if (members.length === 0) return null;

          return (
            <section key={group} className="space-y-2">
              <h2 className="text-sm font-medium">
                {CREW_GROUP_LABELS[group]} ({members.length})
              </h2>
              <ul className="divide-y rounded-md border">
                {members.map((member) => (
                <li key={member.id} className="p-3">
                    <CrewMemberRow member={member} />
                </li>   
                ))}
              </ul>
            </section>
          );
        })
      )}

      {inactive.length > 0 && (
        <details className="rounded-md border">
          <summary className="cursor-pointer p-3 text-sm font-medium">
            Inactive ({inactive.length})
          </summary>
          <ul className="divide-y border-t">
            {inactive.map((member) => (
              <li
                key={member.id}
                className="flex items-start justify-between gap-4 p-3"
                >
                <div className="space-y-1">
                    <p className="font-medium">{member.name}</p>
                    <p className="text-xs text-muted-foreground">
                    {member.role} · Left{" "}
                    {dateFormat.format(new Date(member.deactivated_at as string))}
                    </p>
                </div>
                <ActiveToggleButton crewMemberId={member.id} active={false} />
                </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}