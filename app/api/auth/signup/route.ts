/**
 * POST /api/auth/signup
 * ═════════════════════
 *
 * Server-side email signup. Same security goal as /api/auth/login:
 * tokens never return in the browser JSON body.
 *
 * Guards (in order): same-origin + JSON body, password policy, our own rate
 * limit, the invite list (lib/auth/beta-access.ts), then Turnstile at Supabase.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clientIp, readAuthRequest, tooManyAttempts } from "@/lib/auth/auth-request";
import { newPasswordSchema } from "@/lib/auth/password-policy";
import { INVITE_ONLY_MESSAGE, mayCreateAccount } from "@/lib/auth/beta-access";
import { checkAuthLimit, retryAfterSeconds } from "@/lib/middleware/rate-limit";

const signupSchema = z.object({
  email: z.string().email("Enter a valid email address.").max(254),
  password: newPasswordSchema,
  // Cloudflare Turnstile token (production). Supabase verifies with the
  // Secret Key configured in Dashboard → Auth → CAPTCHA.
  captchaToken: z.string().min(1).max(2048).optional(),
});

export async function POST(request: Request) {
  const body = await readAuthRequest(request, signupSchema);
  if (!body.ok) return body.response;
  const { email, password, captchaToken } = body.data;

  const limit = await checkAuthLimit("signup", clientIp(request.headers), email);
  if (limit.limited) return tooManyAttempts(retryAfterSeconds(limit));

  if (!(await mayCreateAccount(email))) {
    return NextResponse.json(
      { code: "INVITE_ONLY", error: INVITE_ONLY_MESSAGE },
      { status: 403 }
    );
  }

  const origin = new URL(request.url).origin;
  const supabase = await createClient();

  // Name is intentionally not collected here — it is captured during
  // onboarding (Step 1) and written to public.users via completeOnboarding.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Confirmation email lands on our dedicated page (not the marketing home).
      // Must be allowlisted in Supabase → Auth → URL Configuration → Redirect URLs.
      emailRedirectTo: `${origin}/confirmed`,
      ...(captchaToken ? { captchaToken } : {}),
    },
  });

  if (error) {
    if (error.code === "captcha_failed" || /captcha|turnstile/i.test(error.message)) {
      return NextResponse.json(
        { error: "Human verification failed. Please try again." },
        { status: 400 }
      );
    }
    if (error.code === "weak_password") {
      return NextResponse.json(
        { error: "That password is too easy to guess. Try a longer one." },
        { status: 400 }
      );
    }
    if (error.status === 429) return tooManyAttempts(60);
    return NextResponse.json(
      { error: "Could not create account. Try a different email or try again." },
      { status: 400 }
    );
  }

  // DUPLICATE-EMAIL TRAP: with Supabase's email-enumeration protection ON
  // (the default), signUp() for an already-registered email returns NO error
  // and a decoy user whose `identities` array is EMPTY — and no real email is
  // sent. Without this check the UI would show "Check your email" forever.
  // An empty identities array is the documented signal for "already exists".
  if (data.user && (data.user.identities?.length ?? 0) === 0) {
    return NextResponse.json(
      {
        code: "ACCOUNT_EXISTS",
        error:
          "An account with this email already exists. Log in instead — if you signed up with Google, use Continue with Google.",
      },
      { status: 409 }
    );
  }

  // If email confirmation is required, session is null and cookies stay empty.
  // If auto-confirm is on, session cookies are set httpOnly on this response.
  return NextResponse.json({
    ok: true,
    needsConfirmation: !data.session,
  });
}
