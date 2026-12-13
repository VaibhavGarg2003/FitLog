/**
 * Rate Limiter — Protects Free-Tier LLM Budgets
 * ═══════════════════════════════════════════════
 *
 * WHY RATE LIMIT?
 * ───────────────
 * Free LLM APIs have daily/minute limits. Without rate limiting,
 * a single user refreshing the page 50 times could exhaust the
 * entire free tier for ALL users.
 *
 * WHAT WE LIMIT:
 * ──────────────
 * - AI meal parsing: 15 requests per user per day
 * - AI reports: at most 2 per report period (database) + 16/30 days backstop
 * - Auth routes: NOT limited here (handled by Supabase's built-in rate limiting)
 *
 * GRACEFUL DEGRADATION:
 * ─────────────────────
 * If Upstash Redis is not configured (empty URL/token), the rate limiter
 * returns { limited: false } — effectively disabled. This means:
 * - Development works without Redis
 * - Only production needs Upstash configured
 *
 * USES: @upstash/ratelimit + @upstash/redis (already in package.json)
 */

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/** Whether Upstash is configured. If not, rate limiting is disabled. */
const isConfigured = !!(
  process.env.UPSTASH_REDIS_REST_URL &&
  process.env.UPSTASH_REDIS_REST_TOKEN
);

// FAIL-OPEN is a deliberate choice: a fitness app should degrade, not die,
// when Redis blips (a bank would fail closed). But prod running with the
// limiter silently OFF must be loud — it means the LLM budget is unguarded.
if (!isConfigured && process.env.NODE_ENV === "production") {
  console.warn(
    "[rate-limit] Upstash Redis is NOT configured — rate limiting is " +
      "DISABLED in production. AI endpoints are unmetered."
  );
}

/**
 * Create a Redis client.
 * Only created if environment variables are set.
 */
function getRedis(): Redis | null {
  if (!isConfigured) return null;

  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    // The client's default retry schedule spent ~4.5s failing against a host
    // that no longer resolves — nearly half the ~10s function budget, before
    // the AI call even started. One quick retry covers a genuine blip; a dead
    // Redis should be noticed fast and bypassed (see runLimit below).
    retry: { retries: 1, backoff: () => 100 },
  });
}

/** How long a rate-limit check may take before we stop waiting for it. */
const LIMIT_CHECK_TIMEOUT_MS = 1500;

/**
 * Run a limiter, FAILING OPEN when Redis is unreachable.
 *
 * The header of this file has always said fail-open is the deliberate choice —
 * "a fitness app should degrade, not die, when Redis blips". It was only
 * implemented for the NOT-CONFIGURED case. A configured Redis that could not be
 * reached threw straight out of `limiter.limit()`, so every AI route answered
 * 500 and the user saw "Something went wrong" for a problem in a metering
 * service they never interact with.
 *
 * That is what happened when the Upstash database was deleted: DNS for its
 * hostname returned NXDOMAIN, and meal parsing, workout parsing and weekly
 * insights all went down together — although all three AI providers were up.
 *
 * Now an unreachable or slow Redis lets the request through and logs loudly.
 * The cost is that the AI budget is unmetered while Redis is down; the warning
 * is how that gets noticed, exactly as for the not-configured case above.
 */
async function runLimit(
  limiter: Ratelimit,
  userId: string,
  name: string
): Promise<RateLimitResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const result = await Promise.race([
      limiter.limit(userId),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`timed out after ${LIMIT_CHECK_TIMEOUT_MS}ms`)),
          LIMIT_CHECK_TIMEOUT_MS
        );
      }),
    ]);

    return {
      limited: !result.success,
      remaining: result.remaining,
      resetAt: new Date(result.reset),
      metered: true,
    };
  } catch (error) {
    const reason =
      error instanceof Error
        ? `${error.message}${error.cause ? ` (${String((error.cause as { code?: string }).code ?? error.cause)})` : ""}`
        : String(error);

    console.warn(
      `[rate-limit] ${name}: Redis unreachable — FAILING OPEN, request allowed ` +
        `and NOT metered. Check UPSTASH_REDIS_REST_URL. Cause: ${reason}`
    );
    return { limited: false };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * AI Meal Parsing Rate Limiter
 * ────────────────────────────
 * 15 requests per user per 24-hour sliding window.
 *
 * WHY 15?
 * Most users log 3-4 meals per day. 15 allows for:
 * - 4 meals/day × 3 = 12 requests (normal use)
 * - 3 extra for retries or corrections
 */
const mealParserLimiter = (() => {
  const redis = getRedis();
  if (!redis) return null;

  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(15, "1 d"),
    prefix: "fitlog:ai:meal",
    // prefix ensures this limiter's keys don't collide with others
  });
})();

/**
 * AI Report Rate Limiter (backstop)
 * ─────────────────────────────────
 * 16 generations per user per 30-day sliding window, across ALL report types.
 *
 * The real per-report rule lives in the database (period_insights.attempts:
 * at most 2 generations per week/month/quarter/year). This is only a
 * backstop against bugs or enumeration. A normal month is ~4 weekly + 1
 * monthly (+1 quarterly/yearly at a boundary), each possibly regenerated
 * once — 16 leaves room for that and nothing like abuse.
 */
const reportLimiter = (() => {
  const redis = getRedis();
  if (!redis) return null;

  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(16, "30 d"),
    prefix: "fitlog:ai:report",
  });
})();

/**
 * AI Workout Parsing Rate Limiter
 * ───────────────────────────────
 * 10 requests per user per 24-hour sliding window.
 *
 * WHY 10 (and not the meal parser's 15)?
 * A workout is logged once a day, not four times. 10 covers the session plus
 * re-parses after an edit, and keeps its own budget: a user who has spent the
 * day describing meals must still be able to log the gym.
 *
 * WHY ITS OWN PREFIX: shared keys would make one feature's traffic silently
 * throttle the other, and the two limits are tuned for different behaviour.
 */
const workoutParserLimiter = (() => {
  const redis = getRedis();
  if (!redis) return null;

  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, "1 d"),
    prefix: "fitlog:ai:workout",
  });
})();

/**
 * Buddy-handle Lookup Rate Limiter
 * ────────────────────────────────
 * 60 exact-handle lookups per user per hour. Lookups are read-only and only
 * reveal opted-in users' public handle/name/avatar, so failing OPEN (like the
 * AI limiters) is acceptable here; the limit just makes scraping handles by
 * guessing slow. Buddy WRITES are limited in Postgres instead
 * (social.service.ts), which fails closed.
 */
const handleLookupLimiter = (() => {
  const redis = getRedis();
  if (!redis) return null;

  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(60, "1 h"),
    prefix: "fitlog:social:lookup",
  });
})();

/**
 * Account Export Rate Limiter
 * ───────────────────────────
 * 5 downloads per user per hour. An export reads every table the user owns,
 * so it is the most expensive single request in the app; nobody needs more
 * than a couple in a row. Fails open like the others: being unable to
 * download your own data because Redis blipped would be the worse failure.
 */
const accountExportLimiter = (() => {
  const redis = getRedis();
  if (!redis) return null;

  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, "1 h"),
    prefix: "fitlog:account:export",
  });
})();

export interface RateLimitResult {
  limited: boolean;
  remaining?: number;
  resetAt?: Date;
  /**
   * True only when Redis actually counted this request. False when the
   * limiter is off or failed open — a caller that refunds its own quota on
   * failure (AI reports) must not refund an unmetered call, or retries would
   * be unlimited while Redis is down.
   */
  metered?: boolean;
}

/**
 * Check if a user has exceeded their AI meal parsing rate limit.
 *
 * @returns { limited: false } if Redis is not configured (development mode)
 */
export async function checkMealParserLimit(
  userId: string
): Promise<RateLimitResult> {
  if (!mealParserLimiter) {
    return { limited: false };
  }

  return runLimit(mealParserLimiter, userId, "meal parser");
}

/**
 * Check if a user has exceeded their AI workout parsing rate limit.
 *
 * @returns { limited: false } if Redis is not configured (development mode)
 */
export async function checkWorkoutParserLimit(
  userId: string
): Promise<RateLimitResult> {
  if (!workoutParserLimiter) {
    return { limited: false };
  }

  return runLimit(workoutParserLimiter, userId, "workout parser");
}

/**
 * Backstop for AI report generation (all report types together).
 */
export async function checkReportLimit(
  userId: string
): Promise<RateLimitResult> {
  if (!reportLimiter) {
    return { limited: false };
  }

  return runLimit(reportLimiter, userId, "AI report");
}

/**
 * Check the buddy-handle lookup limit.
 *
 * @returns { limited: false } if Redis is not configured (development mode)
 */
export async function checkHandleLookupLimit(
  userId: string
): Promise<RateLimitResult> {
  if (!handleLookupLimiter) {
    return { limited: false };
  }

  return runLimit(handleLookupLimiter, userId, "handle lookup");
}

/**
 * Check the "Download my data" limit.
 *
 * @returns { limited: false } if Redis is not configured (development mode)
 */
export async function checkAccountExportLimit(
  userId: string
): Promise<RateLimitResult> {
  if (!accountExportLimiter) {
    return { limited: false };
  }

  return runLimit(accountExportLimiter, userId, "account export");
}

// ─────────────────────────────────────────────────────────────
// AUTH LIMITERS
// ─────────────────────────────────────────────────────────────
// Supabase rate-limits auth by IP, but every auth call reaches Supabase from
// a Vercel server, so Supabase sees a handful of Vercel IPs instead of the
// real visitors: its per-IP limits either trip for everyone at once or never.
// These limits run HERE, where the real client IP is known.
//
// Two windows per action: one per client IP (stops one machine spraying many
// accounts) and one per target identity (stops many machines hammering one
// account). Emails are hashed before they become Redis keys, so the metering
// store never holds an address.
//
// Fail-open like the rest of this file: if Redis is down, Supabase's own
// limits and Turnstile still stand between an attacker and an account.

export type AuthAction = "login" | "signup" | "recovery-email" | "password-change";

const AUTH_WINDOWS: Record<
  AuthAction,
  { perIp: [number, `${number} ${"m" | "h"}`]; perIdentity: [number, `${number} ${"m" | "h"}`] }
> = {
  // A person mistyping their password a few times never gets near these.
  login: { perIp: [30, "15 m"], perIdentity: [10, "15 m"] },
  signup: { perIp: [10, "1 h"], perIdentity: [5, "1 h"] },
  // Each one sends an email: keep them scarce (forgot password, resend link).
  "recovery-email": { perIp: [10, "1 h"], perIdentity: [3, "1 h"] },
  // Each attempt checks the current password, i.e. a password guess.
  "password-change": { perIp: [20, "1 h"], perIdentity: [10, "1 h"] },
};

const authLimiters = (() => {
  const redis = getRedis();
  if (!redis) return null;

  const make = (action: AuthAction, scope: "ip" | "id") => {
    const [tokens, window] =
      scope === "ip" ? AUTH_WINDOWS[action].perIp : AUTH_WINDOWS[action].perIdentity;
    return new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(tokens, window),
      prefix: `fitlog:auth:${action}:${scope}`,
    });
  };

  const actions = Object.keys(AUTH_WINDOWS) as AuthAction[];
  return Object.fromEntries(
    actions.map((action) => [action, { ip: make(action, "ip"), id: make(action, "id") }])
  ) as Record<AuthAction, { ip: Ratelimit; id: Ratelimit }>;
})();

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Check an auth attempt against both of its windows.
 *
 * @param identity the email being signed into (any case) or the user id
 * @returns limited when EITHER window is exhausted; `resetAt` is the later reset
 */
export async function checkAuthLimit(
  action: AuthAction,
  ip: string,
  identity: string
): Promise<RateLimitResult> {
  if (!authLimiters) return { limited: false };

  const limiters = authLimiters[action];
  const identityKey = await sha256Hex(identity.trim().toLowerCase());
  const [byIp, byIdentity] = await Promise.all([
    runLimit(limiters.ip, ip, `auth ${action} (ip)`),
    runLimit(limiters.id, identityKey, `auth ${action} (identity)`),
  ]);

  const limited = byIp.limited || byIdentity.limited;
  const resets = [byIp.resetAt, byIdentity.resetAt].filter((d): d is Date => d != null);
  return {
    limited,
    resetAt: resets.length ? new Date(Math.max(...resets.map((d) => d.getTime()))) : undefined,
    metered: Boolean(byIp.metered && byIdentity.metered),
  };
}

/** Seconds until a limited caller may retry (for the Retry-After header). */
export function retryAfterSeconds(result: RateLimitResult): number {
  if (!result.resetAt) return 60;
  return Math.max(1, Math.ceil((result.resetAt.getTime() - Date.now()) / 1000));
}
