"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

import { TextLink } from "@/components/links";
import { cruiseTabs, type CruiseTab } from "./cruise-tabs";

type CruiseNavProps = {
  cruiseId: string;
  /** "MS Horizon · 15 – 21 Dec 2026" */
  title: string;
};

export function CruiseNav({ cruiseId, title }: CruiseNavProps) {
  const pathname = usePathname();
  const tabs = cruiseTabs(cruiseId);

  function isActive(tab: CruiseTab): boolean {
      if (tab.exact) return pathname === tab.href;
      return pathname === tab.href || pathname.startsWith(`${tab.href}/`);
  }

  const tabClass = "whitespace-nowrap border-b-2 py-2 text-sm";

  return (
    <div className="border-b">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-6">
         <nav aria-label="Cruise" className="-mb-px flex min-w-0 flex-1 gap-6 overflow-x-auto">
          {tabs.map((tab) => {
            const active = isActive(tab);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  tabClass,
                  active
                    ? "border-primary font-medium text-foreground"
                    : "border-transparent text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden max-w-[45%] shrink-0 items-center gap-4 text-sm lg:flex">
          <p className="min-w-0 truncate font-medium">{title}</p>
          <TextLink href="/dashboard/cruises" className="shrink-0">
            All cruises
          </TextLink>
        </div>
      </div>
    </div>
  );
}