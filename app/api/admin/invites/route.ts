/**
 * /api/admin/invites — the owner manages the beta invite list.
 *
 *   POST   { email, note? }  invite an address (re-inviting updates the note)
 *   DELETE { email }         withdraw an invite (existing members keep access)
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { guardAdminRequest } from "@/lib/auth/admin-guard";
import { parseJsonBody } from "@/lib/utils/route-guards";
import { addBetaInvite, removeBetaInvite } from "@/lib/repositories/beta-invite.repository";
import { handleRouteError } from "@/lib/utils/errors";

const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254);

const addSchema = z.object({
  email,
  note: z.string().trim().max(200).optional(),
});

export async function POST(request: Request) {
  try {
    const auth = await guardAdminRequest(request, { mutating: true });
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, addSchema);
    if (!body.ok) return body.response;

    const invite = await addBetaInvite(body.data.email, auth.userId, body.data.note);
    return NextResponse.json({ email: invite.email }, { status: 201 });
  } catch (error) {
    return handleRouteError(error, "POST /api/admin/invites");
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await guardAdminRequest(request, { mutating: true });
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, z.object({ email }));
    if (!body.ok) return body.response;

    const removed = await removeBetaInvite(body.data.email);
    return NextResponse.json({ removed });
  } catch (error) {
    return handleRouteError(error, "DELETE /api/admin/invites");
  }
}
