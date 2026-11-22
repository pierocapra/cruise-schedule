import { ArrowRight, type LucideIcon } from "lucide-react";
import Link from "next/link";

// Icon tile colours, from the mockup: teal, amber, grey, green.
const tones = {
  primary: "bg-accent text-primary",
  warning: "bg-warning/10 text-warning",
  muted: "bg-muted text-muted-foreground",
  success: "bg-success/10 text-success",
} as const;

type HubCardProps = {
  title: string;
  description: string;
  icon: LucideIcon;
  tone: keyof typeof tones;
  // No href = not built yet: shown as a plain, dashed card.
  href?: string;
};

export function HubCard({ title, description, icon: Icon, tone, href }: HubCardProps) {
  const body = (
    <>
      <span className={`flex size-10 items-center justify-center rounded-lg ${tones[tone]}`}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="block space-y-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted-foreground">{description}</span>
      </span>
      {href ? (
        <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary">
          Open
          <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      ) : (
        <span className="mt-auto text-sm text-muted-foreground">Coming soon</span>
      )}
    </>
  );

  const base = "flex min-h-40 flex-col gap-4 rounded-xl border bg-card p-5";

  if (!href) {
    return <div className={`${base} border-dashed`}>{body}</div>;
  }

  return (
    <Link
      href={href}
      className={`${base} transition-colors hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >
      {body}
    </Link>
  );
}