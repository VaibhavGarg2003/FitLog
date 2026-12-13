/**
 * Browser error tracking (Sentry) — loaded by Next.js before the app runs
 * ════════════════════════════════════════════════════════════════════════
 *
 * WHY THIS FILE (and not sentry.client.config.ts): with Turbopack builds,
 * Sentry's old client config file is never loaded. Next.js loads
 * `instrumentation-client.ts` itself. Before this file existed, browser
 * errors in production were reported nowhere (launch audit C1).
 *
 * WHAT IT DELIBERATELY DOES NOT DO: SESSION REPLAY
 * This app's screens are a person's weight, meals and private chats. Even
 * with all text masked, a replay is a recording of health-related activity
 * sent to a third party and is not needed to run the app — the kind of
 * tracking that needs a consent banner. Error reports alone are enough to fix
 * bugs, so Replay stays off and the app needs no banner. Do not add
 * replayIntegration() without a consent step and a Privacy Policy update.
 *
 * What a report may contain is limited by lib/observability/sentry-scrub.ts.
 * No DSN (local development) = Sentry does nothing.
 */

import * as Sentry from "@sentry/nextjs";
import { sharedSentryOptions } from "@/lib/observability/sentry-scrub";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  ...sharedSentryOptions,
});

// Lets Sentry time client-side navigations between pages.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
