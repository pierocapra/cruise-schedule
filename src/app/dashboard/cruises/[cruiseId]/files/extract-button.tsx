"use client";

import { useState, useTransition } from "react";

import { TextLink } from "@/components/links";
import { Button } from "@/components/ui/button";

import { extractSourceEvents } from "./actions";
import { Loader2, Sparkles } from "lucide-react";
import { useUnsavedExtractionNotes } from "./extraction-notes-panel";

type ExtractButtonProps = {
  sourceFileId: string;
  cruiseId: string;
  /** Demo visitors get a saved answer: say so beside the button. */
  isDemo: boolean;
};

type ExtractError = { message: string; needsDepartmentNames: boolean };

export function ExtractButton({ sourceFileId, cruiseId, isDemo }: ExtractButtonProps) {  const [isPending, startTransition] = useTransition();
  const unsavedNotes = useUnsavedExtractionNotes();
  // Only failures are shown here. On success the page refreshes and the
  // file's status line reports the result (this button is replaced).
  const [error, setError] = useState<ExtractError | null>(null);

  function handleClick() {
    setError(null);

    startTransition(async () => {
      try {
        const result = await extractSourceEvents(sourceFileId, cruiseId);

        if (!result.ok) {
          setError({
            message: result.message,
            needsDepartmentNames: result.needsDepartmentNames ?? false,
          });
        }
      } catch (err) {
        console.error("ExtractButton: action call failed", err);
        setError({
          message: "Could not reach the server. Check your connection and try again.",
          needsDepartmentNames: false,
        });
      }
    });
  }

  return (
    <div className="space-y-2">
        <Button type="button" size="sm" onClick={handleClick} disabled={isPending || unsavedNotes}>        
          {isPending ? (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" />
            Extracting…
          </>
        ) : (
          <>
            <Sparkles aria-hidden="true" />
            Extract with AI
          </>
        )}
      </Button>

      {isDemo && (
        <p className="text-xs text-muted-foreground">Demo: a saved answer, not live AI.</p>
      )}
      
      {unsavedNotes && !isPending && (
        <p className="text-xs text-muted-foreground">Save your notes first.</p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.needsDepartmentNames ? (
            <>
              Add your department names in{" "}
              <TextLink href="/dashboard/settings">Settings</TextLink> before extracting.
            </>
          ) : (
            error.message
          )}
        </p>
      )}
    </div>
  );
}