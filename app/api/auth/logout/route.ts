/**
 * POST /api/auth/logout
 * ═════════════════════
 *
 * Ends the session on Supabase's server (every device's refresh token for
 * this account is revoked) and clears this browser's httpOnly cookies.
 *
 * HONEST RESULT (launch audit N4): supabase-js keeps the local session when
 * the server call fails, and this route used to answer "ok" regardless — so a
 * shared-phone user could be told they were signed out while still signed in.
 * Now this device's cookies are ALWAYS cleared, and the answer says whether
 * the server-side revoke also worked (`revoked`).
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isCrossSiteRequest } from "@/lib/utils/same-origin";
import { AUTH_COOKIE_OPTIONS } from "@/lib/supabase/cookie-options";

export async function POST(request: Request) {
  // Another site must not be able to sign people out (a nuisance, and it
  // could throw away unsynced data a user agreed to keep).
  if (isCrossSiteRequest(request.headers, request.url)) {
    return NextResponse.json({ error: "Cross-site request refused" }, { status: 403 });
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    // The server-side revoke failed and supabase-js left the session in
    // place. Clear Supabase's cookies on this device ourselves.
    const cookieStore = await cookies();
    for (const { name } of cookieStore.getAll()) {
      if (name.startsWith("sb-")) {
        cookieStore.set(name, "", { ...AUTH_COOKIE_OPTIONS, maxAge: 0 });
      }
    }
    console.error("[auth] server-side sign-out failed:", error.code ?? error.status);
    return NextResponse.json({ ok: true, revoked: false });
  }

  return NextResponse.json({ ok: true, revoked: true });
}
