export type CruiseTab = { label: string; href: string; exact?: boolean };

/** The cruise's pages, in the order the work is done. Used by the tabs and the step links. */
export function cruiseTabs(cruiseId: string): CruiseTab[] {
  const base = `/dashboard/cruises/${cruiseId}`;

  return [
    // Exact: every cruise page starts with the hub's path.
    { label: "Overview", href: base, exact: true },
    { label: "Sources", href: `${base}/files` },
    { label: "Review", href: `${base}/review` },
    { label: "Crew on board", href: `${base}/crew` },
    { label: "Schedule", href: `${base}/schedule` },
    { label: "Outputs", href: `${base}/outputs` },
  ];
}