/**
 * Sentry — Edge runtime (the proxy). Loaded by instrumentation.ts.
 * What a report may contain is limited by lib/observability/sentry-scrub.ts.
 */
import * as Sentry from "@sentry/nextjs";
import { sharedSentryOptions } from "@/lib/observability/sentry-scrub";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  ...sharedSentryOptions,
});
