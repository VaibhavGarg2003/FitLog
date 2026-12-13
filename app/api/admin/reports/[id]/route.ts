/**
 * PATCH /api/admin/reports/:id — the owner acts on a user report.
 *
 * Body, one of:
 *   { resolution }  mark it reviewed, saying what was done in plain words
 *                   ("Warned the sender", "No action: not abusive"). Kept with
 *                   the report as the record of how the complaint was handled.
 *   { legalHold }   true = keep it past its normal deletion date (a dispute,
 *                   a request from the authorities); false = release it.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { guardAdminRequest } from "@/lib/auth/admin-guard";
import { parseJsonBody, validate } from "@/lib/utils/route-guards";
import { markReportReviewed, setReportLegalHold } from "@/lib/repositories/social.repository";
import { handleRouteError } from "@/lib/utils/errors";

const bodySchema = z.union([
  z.object({ resolution: z.string().trim().min(3, "Say briefly what was done.").max(500) }),
  z.object({ legalHold: z.boolean() }),
]);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await guardAdminRequest(request, { mutating: true });
    if (!auth.ok) return auth.response;

    const id = validate(z.string().uuid(), (await params).id, "Invalid report id");
    if (!id.ok) return id.response;
    const body = await parseJsonBody(request, bodySchema);
    if (!body.ok) return body.response;

    if ("legalHold" in body.data) {
      const held = await setReportLegalHold(id.data, body.data.legalHold);
      if (!held) return NextResponse.json({ error: "Report not found" }, { status: 404 });
      return NextResponse.json({ legalHold: body.data.legalHold });
    }

    const updated = await markReportReviewed(id.data, auth.userId, body.data.resolution);
    if (!updated) {
      return NextResponse.json({ error: "Report not found or already reviewed" }, { status: 404 });
    }
    return NextResponse.json({ reviewed: true });
  } catch (error) {
    return handleRouteError(error, "PATCH /api/admin/reports/[id]");
  }
}
