type Step = { title: string; text: string };

// Titles match the cruise tabs, so the guide and the app use the same words.
const STEPS: readonly Step[] = [
  {
    title: "Sources",
    text: "Upload the entertainment schedule (PDF, spreadsheet or text file) or paste it, then click Extract with AI. The AI keeps only your department's events.",
  },
  {
    title: "Review",
    text: "The AI can make mistakes, so check each event against the original text shown under it. Correct what's wrong, add what's missing, and approve the rest.",
  },
  {
    title: "Crew on board",
    text: "Tick who is working on this cruise and add their days off. You can copy the crew from another cruise.",
  },
  {
    title: "Schedule",
    text: "Draft with AI suggests who works on each event. Change anything you like, then accept each day when you're happy with it.",
  },
  {
    title: "Outputs",
    text: "Send each person their calls on WhatsApp, or print the call sheet, personal schedules and weekly grid. Only accepted calls appear here.",
  },
];

/** The five steps of a cruise, in the order the tabs show them. */
export function HowItWorks() {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Every cruise goes through the same five steps. Each one has its own tab inside the
        cruise.
      </p>
      <ol className="space-y-4">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-medium text-primary"
            >
              {index + 1}
            </span>
            <div className="space-y-0.5">
              <h3 className="font-medium">{step.title}</h3>
              <p className="text-sm text-muted-foreground">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">
        The AI only suggests. Nothing reaches your crew until you accept it and send it
        yourself.
      </p>
    </div>
  );
}

/** The same guide, closed until asked for: for people who already know the app. */
export function HowItWorksToggle() {
  return (
    <details className="rounded-xl border bg-card">
      <summary className="cursor-pointer px-4 py-3 font-medium">How it works</summary>
      <div className="border-t p-4">
        <HowItWorks />
      </div>
    </details>
  );
}