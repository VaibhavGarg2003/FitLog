/**
 * Sentry Client Config — Browser-Side Error Tracking
 * ═══════════════════════════════════════════════════
 *
 * WHAT SENTRY DOES IN THE BROWSER:
 * ────────────────────────────────
 * - Catches unhandled JavaScript errors (TypeError, ReferenceError)
 * - Catches unhandled Promise rejections (API call fails silently)
 * - Tracks performance (how long pages take to load)
 *
 * WHAT IT DELIBERATELY DOES NOT DO: SESSION REPLAY
 * ────────────────────────────────────────────────
 * Replay records a reconstruction of the screen and sends it to Sentry.
 * This app's screens are a person's weight, meals and private chats. Even
 * with all text masked that is a recording of health-related activity going
 * to a third party, and it is not needed to run the app — which is exactly
 * the kind of tracking that needs a consent banner. Error reports alone are
 * enough to fix bugs, so Replay stays off and the app needs no banner.
 * Do not add replayIntegration() back without adding a consent step and
 * updating the Privacy Policy (app/(legal)/privacy/page.tsx).
 *
 * All this data is sent to Sentry's servers asynchronously
 * (fire-and-forget) — the user never notices.
 *
 * WHY DO WE NEED BOTH CLIENT AND SERVER CONFIGS?
 * ───────────────────────────────────────────────
 * Browser errors and server errors are different:
 * - Browser: "Cannot read property 'calories' of undefined"
 * - Server: "Database connection timeout", "LLM API 429"
 * They need separate Sentry configurations.
 */
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  // DSN = Data Source Name. Tells the SDK where to send events.
  // If empty/undefined, Sentry does nothing (safe for development).

  tracesSampleRate: 0.1,
  // tracesSampleRate: 0.1 = send 10% of transactions for performance
  // monitoring. 100% would be expensive and noisy. 10% is enough
  // to spot slow pages.

  sendDefaultPii: false,
  // Explicit, though it is the default: never attach cookies, request
  // bodies or user identity to an error report.

  // Don't send errors in development
  enabled: process.env.NODE_ENV === "production",
});
