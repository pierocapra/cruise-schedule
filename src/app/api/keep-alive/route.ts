import { createClient } from "@supabase/supabase-js";

// Supabase pauses free projects that are hardly used for a week. Vercel calls
// this once a day (see vercel.json) so the database always has some activity.

// Several tables, because one query a day may not count as enough activity.
const TABLES = ["cruises", "crew_members", "source_files", "extracted_events", "assignments"];

export async function GET(request: Request) {
  // Vercel sends CRON_SECRET with its own calls. Without the check, anyone
  // could call this as often as they like.
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }

  // Signed out on purpose: RLS returns no rows, but the database still runs
  // the queries, which is all we need.
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );

  const results = await Promise.all(
    TABLES.map((table) => supabase.from(table).select("*").limit(1)),
  );
  const failed = results.filter((result) => result.error !== null);

  if (failed.length > 0) {
    console.error("keep-alive: queries failed", failed.map((result) => result.error));
    // 500 makes the run show as failed in Vercel.
    return Response.json({ ok: false }, { status: 500 });
  }

  return Response.json({ ok: true });
}