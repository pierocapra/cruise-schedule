import { renderToBuffer } from "@react-pdf/renderer";
import type { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth";
import { callSheetDocument } from "@/lib/outputs/call-sheet-pdf";
import { buildPublishedSchedule } from "@/lib/outputs/published-schedule";
import { listDays } from "@/lib/scheduling/schedule-overview";

import { loadSchedule } from "../../schedule/load-schedule";

type CallSheetContext = { params: Promise<{ cruiseId: string }> };

/** GET …/outputs/call-sheet?day=2027-01-06, or ?day=all. */
export async function GET(request: NextRequest, { params }: CallSheetContext) {
  const { cruiseId } = await params;
  const { supabase } = await requireUser();

  const result = await loadSchedule(supabase, cruiseId);
  if (result.status === "not_found") {
    return new Response("Cruise not found.", { status: 404 });
  }
  if (result.status === "error") {
    console.error("call-sheet: load failed", { cruiseId, error: result.error });
    return new Response("Could not load the schedule. Please try again.", { status: 500 });
  }

  const { cruise, events, assignments, crew, onBoardIds, daysOff } = result.data;
  const cruiseDays = listDays(cruise.start_date, cruise.end_date);

  // No fallback to another day here: a printed sheet for the wrong day is worse than an error.
  const requested = request.nextUrl.searchParams.get("day") ?? "";
  const selected = requested === "all" ? cruiseDays : cruiseDays.filter((d) => d === requested);
  if (selected.length === 0) {
    return new Response("That day isn't part of this cruise.", { status: 404 });
  }

  const days = buildPublishedSchedule({
    days: selected,
    events,
    assignments,
    crew,
    onBoardIds,
    daysOff,
  });

  try {
    const pdf = await renderToBuffer(callSheetDocument({ ship: cruise.ship, days }));
    const name = requested === "all" ? "call-sheet-cruise" : `call-sheet-${requested}`;

    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        // inline: opens in the browser, ready to print; the name is used on save.
        "Content-Disposition": `inline; filename="${name}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("call-sheet: render failed", { cruiseId, day: requested, error: err });
    return new Response("Could not create the PDF. Please try again.", { status: 500 });
  }
}