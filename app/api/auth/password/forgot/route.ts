/**
 * POST /api/auth/password/forgot
 * ══════════════════════════════
 *
 * Sends a password-reset email. The answer is the same whether or not the
 * address has an account, so this cannot be used to discover who is a member.
 *
 * The email link opens /auth/reset, which turns it into a signed-in session
 * plus a one-time reset grant, then shows the "choose a new password" form.
 * That URL must be in Supabase → Auth → URL Configuration → Redirect URLs.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clientIp, readAuthRequest, tooManyAttempts } from "@/lib/auth/auth-request";
import { checkAuthLimit, retryAfterSeconds } from "@/lib/middleware/rate-limit";

const schema = z.object({
  email: z.string().email("Enter a valid email address.").max(254),
  captchaToken: z.string().min(1).max(2048).optional(),
});

const SENT_MESSAGE =
  "If an account exists for that email, a reset link is on its way. Check your inbox (and spam).";

export async function POST(request: Request) {
  const body = await readAuthRequest(request, schema);
  if (!body.ok) return body.response;
  const { email, captchaToken } = body.data;

  const limit = await checkAuthLimit("recovery-email", clientIp(request.headers), email);
  if (limit.limited) return tooManyAttempts(retryAfterSeconds(limit));

  const origin = new URL(request.url).origin;
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/reset`,
    ...(captchaToken ? { captchaToken } : {}),
  });

  if (error) {
    if (error.code === "captcha_failed" || /captcha|turnstile/i.test(error.message)) {
      return NextResponse.json(
        { error: "Human verification failed. Please try again." },
        { status: 400 }
      );
    }
    if (error.status === 429) return tooManyAttempts(60);
    // Anything else: log the code only (never the address) and answer as if
    // sent, so failures do not reveal whether the account exists.
    console.error("[auth] reset email failed:", error.code ?? error.status);
  }

  return NextResponse.json({ ok: true, message: SENT_MESSAGE });
}
