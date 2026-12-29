import type { NextRequest } from "next/server";

import { callSheetDocument } from "@/lib/outputs/call-sheet-pdf";

import { loadPdfData, pdfResponse } from "../pdf-response";

type CallSheetContext = { params: Promise<{ cruiseId: string }> };

/** GET …/outputs/call-sheet?day=2027-01-06, or ?day=all. */
export async function GET(request: NextRequest, { params }: CallSheetContext) {
  const { cruiseId } = await params;

  const data = await loadPdfData(request, cruiseId);
  if (!data.ok) return data.response;

  return pdfResponse(
    callSheetDocument({ ship: data.ship, days: data.days }),
    `call-sheet-${data.period}`,
  );
}