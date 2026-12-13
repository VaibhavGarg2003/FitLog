/**
 * Sentry — Node.js server (API routes, server components). Loaded by
 * instrumentation.ts. SENTRY_DSN has no NEXT_PUBLIC_ prefix: server-only.
 * What a report may contain is limited by lib/observability/sentry-scrub.ts.
 */
import * as Sentry from "@sentry/nextjs";
import { sharedSentryOptions } from "@/lib/observability/sentry-scrub";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  ...sharedSentryOptions,
});
