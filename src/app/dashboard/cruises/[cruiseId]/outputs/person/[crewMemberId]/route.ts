import type { NextRequest } from "next/server";

import { fileNamePart } from "@/lib/outputs/file-name";
import { personDocument } from "@/lib/outputs/person-pdf";

import { loadPdfData, pdfResponse } from "../../pdf-response";

type PersonPdfContext = { params: Promise<{ cruiseId: string; crewMemberId: string }> };

/** GET …/outputs/person/<id>?day=2027-01-06, or ?day=all. */
export async function GET(request: NextRequest, { params }: PersonPdfContext) {
  const { cruiseId, crewMemberId } = await params;

  const data = await loadPdfData(request, cruiseId);
  if (!data.ok) return data.response;

  // This person's part of each day.
  const days = data.days.flatMap((day) =>
    day.people
      .filter((person) => person.crewMemberId === crewMemberId)
      .map((person) => ({ date: day.date, person })),
  );
  if (days.length === 0) {
    return new Response("That person isn't part of this cruise.", { status: 404 });
  }

  const { name, groupLabel } = days[0].person;

  return pdfResponse(
    personDocument({ ship: data.ship, name, groupLabel, days }),
    `${fileNamePart(name)}-${data.period}`,
  );
}