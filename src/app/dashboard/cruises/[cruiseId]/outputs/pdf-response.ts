import { renderToBuffer } from "@react-pdf/renderer";
import type { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth";
import { buildPublishedSchedule, type PublishedDay } from "@/lib/outputs/published-schedule";
import { listDays } from "@/lib/scheduling/schedule-overview";

import { loadSchedule } from "../schedule/load-schedule";

/** Whatever renderToBuffer accepts: a <Document> element. */
type PdfDocument = Parameters<typeof renderToBuffer>[0];

type PdfData =
  | { ok: true; ship: string | null; days: PublishedDay[]; period: string }
  | { ok: false; response: Response };

function refuse(message: string, status: number): PdfData {
  return { ok: false, response: new Response(message, { status }) };
}

/** What every PDF route needs: the login check, and the days asked for in ?day=. */
export async function loadPdfData(request: NextRequest, cruiseId: string): Promise<PdfData> {
  const { supabase } = await requireUser();

  const result = await loadSchedule(supabase, cruiseId);
  if (result.status === "not_found") {
    return refuse("Cruise not found.", 404);
  }
  if (result.status === "error") {
    console.error("loadPdfData: load failed", { cruiseId, error: result.error });
    return refuse("Could not load the schedule. Please try again.", 500);
  }

  const { cruise, events, assignments, crew, onBoardIds, daysOff } = result.data;
  const cruiseDays = listDays(cruise.start_date, cruise.end_date);

  // No fallback to another day here: a printed sheet for the wrong day is worse than an error.
  const requested = request.nextUrl.searchParams.get("day") ?? "";
  const selected = requested === "all" ? cruiseDays : cruiseDays.filter((d) => d === requested);
  if (selected.length === 0) {
    return refuse("That day isn't part of this cruise.", 404);
  }

  return {
    ok: true,
    ship: cruise.ship,
    days: buildPublishedSchedule({
      days: selected,
      events,
      assignments,
      crew,
      onBoardIds,
      daysOff,
    }),
    // For the file name.
    period: requested === "all" ? "cruise" : requested,
  };
}

/** Turns a PDF document into the response the browser opens. */
export async function pdfResponse(document: PdfDocument, fileName: string): Promise<Response> {
  try {
    const pdf = await renderToBuffer(document);

    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        // inline: opens in the browser, ready to print; the name is used on save.
        "Content-Disposition": `inline; filename="${fileName}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("pdfResponse: render failed", { fileName, error: err });
    return new Response("Could not create the PDF. Please try again.", { status: 500 });
  }
}