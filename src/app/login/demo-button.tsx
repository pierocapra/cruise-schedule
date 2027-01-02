"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

import { createDemoCruise } from "./actions";

export function DemoButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Next.js keeps this page alive, state included, after moving to Home.
  // Effects are cleaned up when it is hidden, so reset the button then:
  // otherwise "Leave demo" comes back to one still saying "Preparing…".
  useEffect(() => {
    return () => setLoading(false);
  }, []);

  async function startDemo() {
    setLoading(true);
    setError(null);
    const supabase = createClient();

    try {
      // From the browser on purpose: Supabase limits anonymous sign-ins per
      // IP address. From our server, all visitors would share one limit.
      const { error: signInError } = await supabase.auth.signInAnonymously();
      if (signInError) {
        console.error("Demo sign-in failed:", signInError.message);
        setError(
          signInError.status === 429
            ? "The demo was started too many times from your network. Please try again in an hour."
            : "Could not start the demo. Please try again.",
        );
        setLoading(false);
        return;
      }

      const result = await createDemoCruise();
      if (!result.ok) {
        // Leave no half-filled demo behind: the next click starts afresh.
        await supabase.auth.signOut({ scope: "local" });
        setError(result.message);
        setLoading(false);
        return;
      }

      // Still loading on purpose: the button stays disabled until Home opens.
      router.push("/dashboard");
    } catch (err) {
      console.error("DemoButton: start failed", err);
      await supabase.auth.signOut({ scope: "local" });
      setError("Could not reach the server. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={startDemo}
        disabled={loading}
        className="h-11 w-full text-base"
      >
        {loading ? "Preparing your demo…" : "Try the demo"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}