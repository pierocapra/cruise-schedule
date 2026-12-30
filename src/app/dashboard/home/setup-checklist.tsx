import { Check } from "lucide-react";

import { TextLink } from "@/components/links";
import { cn } from "@/lib/utils";

export type SetupProgress = {
  hasDepartmentNames: boolean;
  hasCrew: boolean;
  hasCruise: boolean;
};

export function isSetupDone(setup: SetupProgress): boolean {
  return setup.hasDepartmentNames && setup.hasCrew && setup.hasCruise;
}

/** Three things to do once, ticked from what is really in the account. */
export function SetupChecklist({ setup }: { setup: SetupProgress }) {
  const items = [
    {
      title: "Add your department names",
      text: "The names your department has on the ship's schedule. The AI uses them to find your events.",
      href: "/dashboard/settings",
      link: "Open Settings",
      done: setup.hasDepartmentNames,
    },
    {
      title: "Add your crew",
      text: "Everyone you schedule: cast, band and technicians.",
      href: "/dashboard/crew",
      link: "Open Crew",
      done: setup.hasCrew,
    },
    {
      title: "Create your first cruise",
      text: "Just the ship and the dates. You add the schedule next.",
      href: "/dashboard/cruises",
      link: "Open Cruises",
      done: setup.hasCruise,
    },
  ];
  const doneCount = items.filter((item) => item.done).length;

  return (
    <section aria-labelledby="setup" className="rounded-xl border bg-card">
      <div className="flex items-center justify-between gap-4 border-b px-4 py-3">
        <h2 id="setup" className="font-medium">
          Getting started
        </h2>
        <p className="text-sm text-muted-foreground">
          {doneCount} of {items.length} done
        </p>
      </div>
      <ol className="divide-y">
        {items.map((item, index) => (
          <li key={item.title} className="flex items-start gap-3 px-4 py-3">
            <span
              aria-hidden="true"
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium",
                item.done ? "bg-success/10 text-success" : "border text-muted-foreground",
              )}
            >
              {item.done ? <Check className="size-4" /> : index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm font-medium", item.done && "text-muted-foreground")}>
                {item.title}
                {item.done && <span className="sr-only"> (done)</span>}
              </p>
              {!item.done && <p className="text-sm text-muted-foreground">{item.text}</p>}
            </div>
            {!item.done && (
              <TextLink href={item.href} className="shrink-0 text-sm">
                {item.link}
              </TextLink>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}