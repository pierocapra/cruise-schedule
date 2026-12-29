import { FileText, MessageCircle } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { whatsAppLink } from "@/lib/outputs/message-text";
import { cn } from "@/lib/utils";

import { CopyButton } from "./copy-button";

type MessageActionsProps = {
  text: string;
  /** Who or what it is for: "Jade Ferreira", "the call sheet". */
  subject: string;
  /** Off for the whole cruise: the text could be too long for a link. */
  whatsApp: boolean;
  /** Where the PDF version is, if there is one. */
  pdfHref?: string;
};

export function MessageActions({ text, subject, whatsApp, pdfHref }: MessageActionsProps) {
  return (
    <div className="flex shrink-0 items-start gap-2">
      <CopyButton text={text} label={`Copy the message for ${subject}`} />
      {whatsApp && (
        <a
          href={whatsAppLink(text)}
          target="_blank"
          rel="noreferrer"
          aria-label={`Send the message for ${subject} on WhatsApp`}
          className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
        >
          <MessageCircle />
          WhatsApp
        </a>
      )}
      {pdfHref && (
        <a
            href={pdfHref}
            target="_blank"
            aria-label={`Open the PDF for ${subject}`}
            className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
        >
            <FileText />
            PDF
        </a>
        )}
    </div>
  );
}