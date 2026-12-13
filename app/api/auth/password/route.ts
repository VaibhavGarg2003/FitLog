/**
 * POST /api/auth/password
 * ═══════════════════════
 *
 * Sets or changes the password on the CURRENTLY LOGGED-IN account.
 *
 * TWO MODES (decided server-side, never trusted from the client):
 *
 *   • ADD (account has NO password yet — e.g. Google-first user):
 *     just { password }. Being logged in via Google already proves control
 *     of the mailbox, so no further proof is needed for a FIRST password.
 *
 *   • CHANGE (account already has a password):
 *     requires { currentPassword, password } — plus a Turnstile token when
 *     Turnstile is on. We verify currentPassword before updating, so a
 *     stranger at an unlocked laptop (or a stolen session) cannot silently
 *     take over the account by swapping the password.
 *
 * WHY THE TURNSTILE TOKEN: checking the current password IS a password
 * sign-in, and with CAPTCHA protection on, Supabase rejects every password
 * sign-in that has no token. Before this, every password change failed with
 * "current password is incorrect" in production.
 *
 * The check uses a BARE supabase-js client with no cookie adapter: a wrong
 * guess changes nothing and the real session cookies are never touched. The
 * throwaway session a right guess creates is revoked straight away.
 *
 * Forgot the current password? /forgot-password → email link → the reset
 * form, which proves identity through the mailbox instead (./reset).
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient as createBareClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { userHasPassword } from "@/lib/repositories/auth.repository";
import { clientIp, readAuthRequest, tooManyAttempts } from "@/lib/auth/auth-request";
import { newPasswordSchema } from "@/lib/auth/password-policy";
import { applyNewPassword } from "@/lib/auth/apply-new-password";
import { checkAuthLimit, retryAfterSeconds } from "@/lib/middleware/rate-limit";

const schema = z.object({
  password: newPasswordSchema,
  currentPassword: z.string().min(1).max(200).optional(),
  captchaToken: z.string().min(1).max(2048).optional(),
});

export async function POST(request: Request) {
  const body = await readAuthRequest(request, schema);
  if (!body.ok) return body.response;
  const { password, currentPassword, captchaToken } = body.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Server decides whether this is add or change — the client can't skip
  // re-authentication by simply omitting currentPassword.
  if (await userHasPassword(user.id)) {
    if (!currentPassword) {
      return NextResponse.json(
        { code: "CURRENT_REQUIRED", error: "Enter your current password." },
        { status: 400 }
      );
    }

    const limit = await checkAuthLimit("password-change", clientIp(request.headers), user.id);
    if (limit.limited) return tooManyAttempts(retryAfterSeconds(limit));

    const verified = await verifyCurrentPassword(user.email, currentPassword, captchaToken);
    if (!verified.ok) {
      return NextResponse.json({ error: verified.error }, { status: verified.status });
    }
  }

  // currentPassword is undefined for a first password (ADD mode).
  const result = await applyNewPassword(supabase, password, currentPassword);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}

/**
 * Check the current password without touching the real session: bare
 * client, in-memory only. Each failure reason gets its own message, so a
 * failed human check is never reported as a wrong password.
 */
async function verifyCurrentPassword(
  email: string,
  password: string,
  captchaToken: string | undefined
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const bare = createBareClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const { error } = await bare.auth.signInWithPassword({
    email,
    password,
    options: captchaToken ? { captchaToken } : undefined,
  });

  if (error) {
    if (error.code === "captcha_failed" || /captcha|turnstile/i.test(error.message)) {
      return { ok: false, status: 400, error: "Human verification failed. Please try again." };
    }
    if (error.status === 429) {
      return { ok: false, status: 429, error: "Too many attempts. Please wait a few minutes." };
    }
    if (error.code === "invalid_credentials") {
      return { ok: false, status: 403, error: "Current password is incorrect." };
    }
    return { ok: false, status: 502, error: "Couldn't check your password right now. Please try again." };
  }

  // The check opened a real (throwaway) session — close just that one.
  await bare.auth.signOut({ scope: "local" }).catch(() => {});
  return { ok: true };
}
