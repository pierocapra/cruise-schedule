import type { NextRequest } from "next/server";

import { weekGridDocument } from "@/lib/outputs/week-grid-pdf";

import { loadPdfData, pdfResponse } from "../pdf-response";

type WeekGridContext = { params: Promise<{ cruiseId: string }> };

/** GET …/outputs/week-grid?day=all. */
export async function GET(request: NextRequest, { params }: WeekGridContext) {
  const { cruiseId } = await params;

  const data = await loadPdfData(request, cruiseId);
  if (!data.ok) return data.response;

  return pdfResponse(
    weekGridDocument({ ship: data.ship, days: data.days }),
    `weekly-grid-${data.period}`,
  );
}