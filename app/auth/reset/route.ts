/**
 * GET /auth/reset — where a password-reset email link lands
 * ═════════════════════════════════════════════════════════
 *
 * Two kinds of link can arrive here:
 *   • ?token_hash=…&type=recovery — from the recommended email template.
 *     Works on ANY device (e.g. asked on a laptop, opened on a phone).
 *   • ?code=… — from Supabase's default template (PKCE). Works only in the
 *     same browser that asked for the reset, because only that browser holds
 *     the PKCE verifier cookie. Supabase marks that verifier as a RECOVERY
 *     one when the reset is requested; any other code (e.g. a sign-in code
 *     replayed here) is refused, so only a real reset link can mint a grant.
 *
 * Either way: verify with Supabase (this signs the user in), record a
 * one-time reset grant, put its token in a cookie scoped to the password
 * API, and show the "choose a new password" form.
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createPasswordResetGrant } from "@/lib/repositories/password-reset.repository";
import { RESET_GRANT_COOKIE, resetGrantCookieOptions } from "@/lib/auth/reset-grant-cookie";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const failed = NextResponse.redirect(`${origin}/forgot-password?error=link_expired`);

  const tokenHash = searchParams.get("token_hash");
  const code = searchParams.get("code");
  const supabase = await createClient();

  let verified = false;
  if (tokenHash && searchParams.get("type") === "recovery") {
    const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
    verified = !error;
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    // auth-js returns redirectType at runtime but its TypeScript type omits it.
    const { redirectType } = data as { redirectType?: string | null };
    verified = !error && redirectType === "recovery";
    // A valid code that was NOT a recovery code still signed someone in here;
    // undo that rather than leave a session this page did not ask for.
    if (!error && !verified) await supabase.auth.signOut({ scope: "local" });
  }
  if (!verified) return failed;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return failed;

  const grant = await createPasswordResetGrant(user.id);
  const response = NextResponse.redirect(`${origin}/reset-password`);
  response.cookies.set(RESET_GRANT_COOKIE, grant, resetGrantCookieOptions);
  return response;
}
