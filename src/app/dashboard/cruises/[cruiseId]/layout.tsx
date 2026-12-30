import { Suspense } from "react";

import { requireUser } from "@/lib/auth";

import { CruiseNav } from "./cruise-nav";
import { StepNav } from "./step-nav";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatDate(isoDate: string): string {
  return dateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

type CruiseLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ cruiseId: string }>;
};

// Awaits nothing: params goes straight to the Suspense child (cacheComponents).
export default function CruiseLayout({ children, params }: CruiseLayoutProps) {
  return (
    <>
      <Suspense fallback={<div className="h-[2.4rem] border-b" />}>
        <CruiseNavLoader params={params} />
      </Suspense>
      {children}
      {/* usePathname() on a dynamic route needs a Suspense boundary. */}
      <Suspense fallback={null}>
        <StepNav />
      </Suspense>
    </>
  );
}

async function CruiseNavLoader({ params }: { params: Promise<{ cruiseId: string }> }) {
  const { cruiseId } = await params;
  const { supabase } = await requireUser();

  const { data: cruise, error } = await supabase
    .from("cruises")
    .select("id, ship, start_date, end_date")
    .eq("id", cruiseId)
    .maybeSingle();

  if (error) {
    console.error("CruiseNavLoader: load failed", { cruiseId, error });
  }
  // Not found (or an error): no bar. The page itself shows the 404 or the error.
  if (!cruise) return null;

  const title = `${cruise.ship ?? "No ship set"} · ${formatDate(cruise.start_date)} – ${formatDate(cruise.end_date)}`;

  return <CruiseNav cruiseId={cruise.id} title={title} />;
}