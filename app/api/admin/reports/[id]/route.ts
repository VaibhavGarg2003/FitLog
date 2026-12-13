/**
 * PATCH /api/admin/reports/:id — the owner marks a user report reviewed.
 *
 * Body: { resolution } — what was done, in plain words (e.g. "Warned the
 * sender", "No action: not abusive"). Kept with the report as the record of
 * how the complaint was handled.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { guardAdminRequest } from "@/lib/auth/admin-guard";
import { parseJsonBody, validate } from "@/lib/utils/route-guards";
import { markReportReviewed } from "@/lib/repositories/social.repository";
import { handleRouteError } from "@/lib/utils/errors";

const bodySchema = z.object({
  resolution: z.string().trim().min(3, "Say briefly what was done.").max(500),
});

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

    const updated = await markReportReviewed(id.data, auth.userId, body.data.resolution);
    if (!updated) {
      return NextResponse.json({ error: "Report not found or already reviewed" }, { status: 404 });
    }
    return NextResponse.json({ reviewed: true });
  } catch (error) {
    return handleRouteError(error, "PATCH /api/admin/reports/[id]");
  }
}
