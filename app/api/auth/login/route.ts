/**
 * POST /api/auth/login
 * ════════════════════
 *
 * Server-side email/password sign-in.
 *
 * WHY NOT signInWithPassword IN THE BROWSER?
 * ──────────────────────────────────────────
 * Client-side auth calls Supabase Auth from the browser. The response body
 * contains access_token + refresh_token in clear JSON — visible in DevTools
 * Network and grab-able by XSS. Here the browser only talks to our origin;
 * the token exchange happens server-side and session is written as httpOnly
 * cookies. Response body is only { ok: true } — never tokens.
 *
 * Guards (in order): same-origin + JSON body (readAuthRequest), our own rate
 * limit on the real client IP (checkAuthLimit), then Turnstile + password at
 * Supabase.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clientIp, readAuthRequest, tooManyAttempts } from "@/lib/auth/auth-request";
import { checkAuthLimit, retryAfterSeconds } from "@/lib/middleware/rate-limit";

const loginSchema = z.object({
  email: z.string().email().max(254),
  // Login accepts any existing password; length rules apply only when one is set.
  password: z.string().min(1).max(200),
  // Cloudflare Turnstile token (production). Supabase verifies with the
  // Secret Key configured in Dashboard → Auth → CAPTCHA.
  captchaToken: z.string().min(1).max(2048).optional(),
});

export async function POST(request: Request) {
  const body = await readAuthRequest(request, loginSchema);
  if (!body.ok) {
    return body.response.status === 400
      ? NextResponse.json({ error: "Invalid email or password" }, { status: 400 })
      : body.response;
  }
  const { email, password, captchaToken } = body.data;

  const limit = await checkAuthLimit("login", clientIp(request.headers), email);
  if (limit.limited) return tooManyAttempts(retryAfterSeconds(limit));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
    options: captchaToken ? { captchaToken } : undefined,
  });

  if (error) {
    // Safe, user-facing messages only — never echo raw provider payloads.
    if (error.code === "email_not_confirmed") {
      return NextResponse.json(
        {
          code: "EMAIL_NOT_CONFIRMED",
          error: "Please confirm your email before signing in.",
        },
        { status: 401 }
      );
    }
    if (error.code === "captcha_failed" || /captcha|turnstile/i.test(error.message)) {
      return NextResponse.json(
        { error: "Human verification failed. Please try again." },
        { status: 401 }
      );
    }
    if (error.status === 429) return tooManyAttempts(60);
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  // Session is in httpOnly Set-Cookie via createClient — no tokens in body.
  return NextResponse.json({ ok: true });
}
