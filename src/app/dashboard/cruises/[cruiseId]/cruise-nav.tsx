"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

type CruiseNavProps = {
  cruiseId: string;
  /** "MS Horizon · 15 – 21 Dec 2026" */
  title: string;
};

type Tab = { label: string; href: string; exact?: boolean };

export function CruiseNav({ cruiseId, title }: CruiseNavProps) {
  const pathname = usePathname();
  const base = `/dashboard/cruises/${cruiseId}`;

  const tabs: Tab[] = [
    // Exact: every cruise page starts with the hub's path.
    { label: "Overview", href: base, exact: true },
    { label: "Sources", href: `${base}/files` },
    { label: "Review", href: `${base}/review` },
    { label: "Crew on board", href: `${base}/crew` },
    { label: "Schedule", href: `${base}/schedule` },
    { label: "Outputs", href: `${base}/outputs` },
  ];

  function isActive(tab: Tab): boolean {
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

        <p className="hidden max-w-[40%] shrink-0 truncate text-sm font-medium md:block">
          {title}
        </p>
      </div>
    </div>
  );
}