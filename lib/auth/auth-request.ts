/**
 * Auth Request Guard — the checks every /api/auth/* POST shares
 * ═════════════════════════════════════════════════════════════
 *
 * 1. SAME ORIGIN. Without this, another website could submit our login form
 *    in the background and sign a visitor into the ATTACKER's account
 *    ("login CSRF"), then read whatever the victim logs. Turnstile is a bot
 *    check, not proof of where a request came from.
 * 2. JSON ONLY. A plain HTML form can only send form-encoded or text bodies.
 *    Requiring application/json means a cross-site form cannot reach the
 *    handler at all, even in a browser that sends no Fetch-Metadata headers.
 * 3. SIZE + SHAPE. The body is read with the shared 16 KB cap and validated
 *    with the route's Zod schema.
 */

import { NextResponse } from "next/server";
import type { z } from "zod";
import { parseJsonBody } from "@/lib/utils/route-guards";
import { isCrossSiteRequest } from "@/lib/utils/same-origin";

type Parsed<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

export async function readAuthRequest<S extends z.ZodType>(
  request: Request,
  schema: S
): Promise<Parsed<z.output<S>>> {
  if (isCrossSiteRequest(request.headers, request.url)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Cross-site request refused" }, { status: 403 }),
    };
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Expected a JSON request" }, { status: 415 }),
    };
  }

  return parseJsonBody(request, schema);
}

/**
 * The caller's IP for rate limiting. On Vercel `x-forwarded-for` is set by the
 * platform (its first entry is the real client), so it cannot be spoofed by
 * the caller. Locally it may be absent; "unknown" then shares one bucket.
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip") || "unknown";
}

/** A 429 with the standard Retry-After header. */
export function tooManyAttempts(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    { error: "Too many attempts. Please wait a few minutes and try again." },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
  );
}
