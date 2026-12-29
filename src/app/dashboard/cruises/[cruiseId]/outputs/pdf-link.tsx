import { FileText } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PdfLinkProps = {
  href: string;
  /** Who or what it is for: "Jade Ferreira", "the weekly grid". */
  subject: string;
};

export function PdfLink({ href, subject }: PdfLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      aria-label={`Open the PDF for ${subject}`}
      className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
    >
      <FileText />
      PDF
    </a>
  );
}