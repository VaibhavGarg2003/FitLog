/**
 * POST /api/auth/resend
 * ═════════════════════
 *
 * Sends the "confirm your email" message again, for someone whose first one
 * never arrived or expired. Answers the same whether or not the address is
 * waiting for confirmation, so it reveals nothing about who has an account.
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

export async function POST(request: Request) {
  const body = await readAuthRequest(request, schema);
  if (!body.ok) return body.response;
  const { email, captchaToken } = body.data;

  const limit = await checkAuthLimit("recovery-email", clientIp(request.headers), email);
  if (limit.limited) return tooManyAttempts(retryAfterSeconds(limit));

  const origin = new URL(request.url).origin;
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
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
    if (error.status === 429) return tooManyAttempts(60);
    console.error("[auth] confirmation resend failed:", error.code ?? error.status);
  }

  return NextResponse.json({
    ok: true,
    message: "If that address is waiting for confirmation, a new link is on its way.",
  });
}
