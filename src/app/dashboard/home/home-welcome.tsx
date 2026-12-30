import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { APP_PURPOSE } from "@/lib/home/app-purpose";
import { cn } from "@/lib/utils";

import { HowItWorks, HowItWorksToggle } from "./how-it-works";
import { isSetupDone, SetupChecklist, type SetupProgress } from "./setup-checklist";

/** Home without a cruise to show: a new account, or every cruise archived. */
export function HomeWelcome({ setup }: { setup: SetupProgress }) {
  if (isSetupDone(setup)) {
    return (
      <div className="space-y-6">
        <header className="space-y-3">
          <h1 className="text-2xl font-semibold">No active cruises</h1>
          <p className="text-muted-foreground">
            All your cruises are archived. Create a new one, or restore one from the list.
          </p>
          <Link href="/dashboard/cruises" className={cn(buttonVariants({ size: "lg" }))}>
            Go to Cruises
          </Link>
        </header>
        <HowItWorksToggle />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Welcome to Cruise Schedule</h1>
        <p className="max-w-2xl text-muted-foreground">{APP_PURPOSE}</p>
      </header>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <SetupChecklist setup={setup} />
        <section aria-labelledby="how-it-works" className="rounded-xl border bg-card">
          <h2 id="how-it-works" className="border-b px-4 py-3 font-medium">
            How it works
          </h2>
          <div className="p-4">
            <HowItWorks />
          </div>
        </section>
      </div>
    </div>
  );
}