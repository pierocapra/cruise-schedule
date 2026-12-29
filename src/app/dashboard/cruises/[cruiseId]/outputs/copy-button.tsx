"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";

type CopyButtonProps = {
  text: string;
  /** What is copied, for screen readers: "Copy the message for Jade Ferreira". */
  label: string;
};

export function CopyButton({ text, label }: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  // "Copied" goes back to "Copy" after two seconds.
  useEffect(() => {
    if (state !== "copied") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      // Browsers only allow this on https or localhost.
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch (err) {
      console.error("CopyButton: copy failed", err);
      setState("failed");
    }
  }

  return (
    <div className="space-y-1">
      <Button type="button" size="sm" variant="outline" aria-label={label} onClick={copy}>
        {state === "copied" ? <Check /> : <Copy />}
        {state === "copied" ? "Copied" : "Copy"}
      </Button>
      <p role="status" className={state === "failed" ? "text-xs text-destructive" : "sr-only"}>
        {state === "copied" && "Copied"}
        {state === "failed" && "Couldn't copy. Select the text and copy it by hand."}
      </p>
    </div>
  );
}