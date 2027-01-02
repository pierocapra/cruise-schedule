import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function requireUser() {
  await connection();

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data) {
    redirect("/login");
  }

  return {
    supabase,
    user: {
      id: data.claims.sub,
      email: data.claims.email,
      /** A "Try the demo" visitor: signed in anonymously, with no email. */
      isDemo: data.claims.is_anonymous === true,
    },
  };
}