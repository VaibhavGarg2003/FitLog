/**
 * Server error tracking (Sentry) — Next.js calls `register` once per server
 * instance, and `onRequestError` for every error a request throws (route
 * handlers, server components, the proxy). Without this file the server and
 * edge Sentry configs were never loaded (launch audit C1).
 */

import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
