import { requireUser } from "@/lib/auth";

/** Shown on every dashboard page, to demo visitors only. */
export async function DemoBar() {
  const { user } = await requireUser();
  if (!user.isDemo) return null;

  return (
    <div className="border-b bg-accent text-accent-foreground">
      <p className="mx-auto max-w-7xl px-6 py-2 text-sm">
        <span className="font-medium">You&apos;re in the demo.</span> The cruise and the crew are
        made up, and this copy is only yours: change anything you like. It&apos;s deleted after a
        day or two.
      </p>
    </div>
  );
}