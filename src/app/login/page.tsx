import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

import { DemoButton } from "./demo-button";
import { GoogleButton } from "./google-button";
import { ScheduleGraphic } from "./schedule-graphic";

const STEPS = [
  {
    title: "Add the ship's schedule",
    text: "Upload the PDF or spreadsheet, or paste the text. AI finds your department's events and leaves out everyone else's.",
  },
  {
    title: "Build your crew's schedule",
    text: "Check the events, then let AI suggest who works on what. The app points out clashes and days off, and you have the final say.",
  },
  {
    title: "Send everyone their calls",
    text: "Each person gets a clear message for WhatsApp. Call sheets and weekly grids are ready to print.",
  },
];

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (data) {
    redirect("/dashboard");
  }

  const { error } = await searchParams;

  return (
    <>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          Sign-in failed. Please try again.
        </p>
      )}
      <GoogleButton />
      <DemoButton />
    </>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <main className="flex w-full flex-1 flex-col">
      <div className="grid flex-1 lg:grid-cols-2">
        <section className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:py-16 xl:pl-24">
          <div className="max-w-lg space-y-6">
            <p className="font-heading text-lg font-semibold text-primary">Cruise Schedule</p>
            <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              Find your crew&apos;s calls in the ship&apos;s schedule
            </h1>
            <p className="text-lg text-muted-foreground">
              For production theatre managers on cruise ships. Add the week&apos;s
              entertainment schedule, and send each cast member, musician and technician the
              calls that are theirs.
            </p>
            <div className="mx-auto max-w-xs space-y-3 text-center">
              <Suspense
                fallback={
                  <>
                    <Button disabled className="h-11 w-full text-base">
                      Continue with Google
                    </Button>
                    <Button disabled variant="outline" className="h-11 w-full text-base">
                      Try the demo
                    </Button>
                  </>
                }
              >
                <LoginContent searchParams={searchParams} />
              </Suspense>
              <p className="text-sm text-muted-foreground">
                Just looking? The demo opens a made-up cruise, no sign-up needed. To use your
                own schedules, continue with your Google account.
              </p>
            </div>
          </div>
        </section>

        <section className="flex items-center overflow-hidden bg-[#0c4a4c] px-6 py-14 sm:px-12">
          <ScheduleGraphic />
        </section>
      </div>

      <section aria-labelledby="how" className="border-t bg-card px-6 py-12 sm:px-12 xl:px-24">
        <h2 id="how" className="text-xl font-semibold">
          How it works
        </h2>
        <ol className="mt-6 grid gap-8 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="space-y-1">
              <h3 className="font-medium">
                {index + 1}. {step.title}
              </h3>
              <p className="max-w-prose text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}