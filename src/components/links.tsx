import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

type LinkProps = ComponentProps<typeof Link>;

const focusRing =
  "rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

// A link inside a sentence: teal plus a faint underline, because colour alone
// doesn't single out a link in running text.
export function TextLink({ className, ...props }: LinkProps) {
  return (
    <Link
      className={cn(
        "font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary",
        focusRing,
        className,
      )}
      {...props}
    />
  );
}

// "Back to …" above a page heading: muted so it doesn't compete with the
// heading. Becomes breadcrumbs in the header in the visual pass.
export function BackLink({ className, children, ...props }: LinkProps) {
  return (
    <Link
      className={cn(
        "inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground",
        focusRing,
        className,
      )}
      {...props}
    >
      <ChevronLeft className="size-4" aria-hidden="true" />
      {children}
    </Link>
  );
}