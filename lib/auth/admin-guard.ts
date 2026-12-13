/**
 * Guard for /api/admin/* routes: same-origin, signed in, expected user, AND an
 * admin. Anyone else gets 404 — the admin API should not even appear to exist.
 */

import { NextResponse } from "next/server";
import { guardRequest } from "@/lib/utils/route-guards";
import { isAdmin } from "@/lib/auth/admin";

export async function guardAdminRequest(request: Request, opts: { mutating: boolean }) {
  const auth = await guardRequest(request, opts);
  if (!auth.ok) return auth;
  if (!isAdmin(auth.userId)) {
    return { ok: false as const, response: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }
  return auth;
}
