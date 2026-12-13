/**
 * POST /api/auth/password/reset
 * ═════════════════════════════
 *
 * The last step of "forgot password": set a new password WITHOUT the old one.
 *
 * That is only allowed with a reset grant — the one-time proof, created by
 * /auth/reset, that this session was opened from a reset email a few minutes
 * ago. A session alone is not enough: otherwise anyone holding a stolen
 * session cookie could skip the current-password check in Settings by
 * calling this route instead.
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { readAuthRequest } from "@/lib/auth/auth-request";
import { newPasswordSchema } from "@/lib/auth/password-policy";
import { applyNewPassword } from "@/lib/auth/apply-new-password";
import { RESET_GRANT_COOKIE, resetGrantCookieOptions } from "@/lib/auth/reset-grant-cookie";
import {
  restorePasswordResetGrant,
  spendPasswordResetGrant,
} from "@/lib/repositories/password-reset.repository";

const schema = z.object({ password: newPasswordSchema });

const linkExpired = () =>
  NextResponse.json(
    {
      code: "RESET_EXPIRED",
      error: "This reset link has expired or was already used. Ask for a new one.",
    },
    { status: 403 }
  );

export async function POST(request: Request) {
  const body = await readAuthRequest(request, schema);
  if (!body.ok) return body.response;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const cookieStore = await cookies();
  const grant = cookieStore.get(RESET_GRANT_COOKIE)?.value;
  if (!grant || !(await spendPasswordResetGrant(user.id, grant))) {
    return linkExpired();
  }

  const result = await applyNewPassword(supabase, body.data.password);
  if (!result.ok) {
    // Nothing changed, so give the grant back: the user can fix the password
    // (e.g. one they used before) and try again with the same link.
    await restorePasswordResetGrant(user.id, grant);
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  cookieStore.set(RESET_GRANT_COOKIE, "", { ...resetGrantCookieOptions, maxAge: 0 });
  return NextResponse.json({ ok: true });
}
