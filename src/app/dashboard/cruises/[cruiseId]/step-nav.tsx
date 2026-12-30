"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { cruiseTabs } from "./cruise-tabs";

/** "Back to Review" and "Next: Schedule" at the end of each step's page. */
export function StepNav() {
  const pathname = usePathname();
  const { cruiseId } = useParams<{ cruiseId: string }>();

  const tabs = cruiseTabs(cruiseId);
  // An exact match: the event and person pages have their own way back.
  const index = tabs.findIndex((tab) => tab.href === pathname);
  // -1 = not a step; 0 = Overview, which has its cards instead.
  if (index < 1) return null;

  const previous = tabs[index - 1];
  const next = tabs[index + 1];

  return (
    <nav aria-label="Steps" className="mx-auto w-full max-w-7xl px-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <Link
          href={previous.href}
          className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
        >
          <ArrowLeft aria-hidden="true" />
          Back to {previous.label}
        </Link>
        {/* Outputs is the last step: nothing comes next. */}
        {next && (
          <Link href={next.href} className={cn(buttonVariants({ size: "lg" }))}>
            Next: {next.label}
            <ArrowRight aria-hidden="true" />
          </Link>
        )}
      </div>
    </nav>
  );
}