import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { formatShortDay } from "@/lib/day-format";
import type { NextStep } from "@/lib/home/home-summary";
import { cn } from "@/lib/utils";

/** "1 event" / "3 events". */
function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** The wording and the link for each step. TypeScript complains if a kind is missing. */
function describeStep(
  step: NextStep,
  cruiseId: string,
): { text: string; button: string; href: string } {
  const base = `/dashboard/cruises/${cruiseId}`;

  switch (step.kind) {
    case "add_schedule":
      return {
        text: "This cruise has no events yet. Start by adding the entertainment schedule.",
        button: "Add the schedule",
        href: `${base}/files`,
      };
    case "review_events":
      return {
        text: `${plural(step.count, "event")} to review. Check the details, then approve them.`,
        button: "Review events",
        href: `${base}/review`,
      };
    case "add_crew":
      return {
        text: "Nobody is on board yet. Choose who is working on this cruise.",
        button: "Choose the crew",
        href: `${base}/crew`,
      };
    case "staff_events":
      return {
        text: `${plural(step.count, "event")} without crew.`,
        button: "Go to Schedule",
        href: `${base}/schedule`,
      };
    case "fix_problems":
      return {
        text: `${plural(step.count, "problem")} to look at in the schedule.`,
        button: "Check the schedule",
        href: `${base}/schedule`,
      };
    case "accept_drafts":
      return {
        text: `${plural(step.count, "call")} still in draft. Check each day, then accept it.`,
        button: "Check the schedule",
        href: `${base}/schedule`,
      };
    case "send_schedules":
      return {
        text: `Everything is accepted. Send your crew their calls for ${formatShortDay(step.day)}.`,
        button: "Send schedules",
        href: `${base}/outputs?day=${step.day}`,
      };
    case "create_cruise":
      return {
        text: "Nothing left to prepare for this cruise. Set up your next one when you're ready.",
        button: "Create a cruise",
        href: "/dashboard/cruises",
      };
  }
}

export function NextStepCard({ step, cruiseId }: { step: NextStep; cruiseId: string }) {
  const { text, button, href } = describeStep(step, cruiseId);

  return (
    <section
      aria-labelledby="next-step"
      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/30 bg-accent p-5"
    >
      <div className="space-y-1">
        <h2 id="next-step" className="text-sm font-medium text-primary">
          Next step
        </h2>
        <p>{text}</p>
      </div>
      <Link href={href} className={cn(buttonVariants({ size: "lg" }))}>
        {button}
        <ArrowRight aria-hidden="true" />
      </Link>
    </section>
  );
}