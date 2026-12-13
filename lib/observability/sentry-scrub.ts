/**
 * Sentry scrubbing — what an error report is allowed to contain
 * ═════════════════════════════════════════════════════════════
 *
 * Error reports leave our infrastructure for Sentry's, so they must not carry
 * the personal data this app exists to hold: meals, weights, chat text, who
 * someone is. `sendDefaultPii: false` already stops Sentry attaching cookies,
 * IPs and user identity by default; this removes what can still slip through:
 *
 *   • request bodies, headers and cookies (bodies here are meals and messages)
 *   • query strings (e.g. /api/foods/search?q=… is what someone ate)
 *   • console breadcrumbs (log lines can quote upstream AI responses)
 *   • any user object a library may have attached
 *
 * What remains — the error, its stack trace, the route path, the release —
 * is what fixing a bug needs.
 */

import type { Breadcrumb, Event } from "@sentry/nextjs";

/** "https://x/api/foods/search?q=paneer" → "https://x/api/foods/search" */
export function stripQuery(url: string): string {
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  if (breadcrumb.category === "console") return null;
  if (typeof breadcrumb.data?.url === "string") {
    breadcrumb.data = { ...breadcrumb.data, url: stripQuery(breadcrumb.data.url) };
  }
  if (typeof breadcrumb.data?.to === "string") {
    breadcrumb.data = { ...breadcrumb.data, to: stripQuery(breadcrumb.data.to) };
  }
  if (typeof breadcrumb.data?.from === "string") {
    breadcrumb.data = { ...breadcrumb.data, from: stripQuery(breadcrumb.data.from) };
  }
  return breadcrumb;
}

export function scrubEvent<T extends Event>(event: T): T {
  delete event.user;
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.headers;
    delete event.request.query_string;
    if (event.request.url) event.request.url = stripQuery(event.request.url);
  }
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs
      .map((crumb) => scrubBreadcrumb(crumb))
      .filter((crumb): crumb is Breadcrumb => crumb !== null);
  }
  return event;
}

/**
 * Options every runtime (browser, Node, Edge) shares.
 *
 * Errors only: performance tracing is OFF. Traces carry span data (URLs,
 * timings, attributes) from every request, which is more data than fixing
 * bugs needs and harder to scrub completely (Codex review, launch round 1).
 */
export const sharedSentryOptions = {
  tracesSampleRate: 0,
  sendDefaultPii: false,
  enabled: process.env.NODE_ENV === "production",
  beforeSend: scrubEvent,
  beforeSendTransaction: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
};
