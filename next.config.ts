/**
 * Next.js Configuration
 * ═════════════════════
 *
 * This file configures how Next.js builds and runs.
 *
 * withSentryConfig wraps the standard config and:
 * 1. Uploads source maps to Sentry during `next build`
 *    (so Sentry can show readable stack traces, not minified code)
 * 2. Wraps the build for Sentry. Initialisation itself lives in
 *    instrumentation.ts (server/edge) and instrumentation-client.ts (browser).
 */
import { withSentryConfig } from "@sentry/nextjs";
import type { NextConfig } from "next";

/**
 * Page-wide Content-Security-Policy — the directives that need no nonce.
 *
 * A policy that also restricts SCRIPTS needs a fresh nonce per request for
 * Next.js's inline scripts (and every page rendered dynamically), so script
 * and style sources are deliberately left unrestricted here. What this does
 * block, at no risk of breaking the app:
 *   object-src 'none'      plugins (Flash-era embed tricks)
 *   base-uri 'self'        an injected <base> re-pointing every relative URL
 *   form-action 'self'     an injected form posting data to another site
 *   frame-ancestors 'none' being framed (clickjacking; X-Frame-Options' successor)
 *   frame-src              only Cloudflare Turnstile may be embedded
 *   worker-src / manifest-src  service worker and manifest from our origin only
 */
const PAGE_CSP = [
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "frame-src https://challenges.cloudflare.com",
  "worker-src 'self'",
  "manifest-src 'self'",
].join("; ");

const nextConfig: NextConfig = {
  // ── Images ────────────────────────────────────────────
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        // Allow images hosted on Supabase Storage.
        // Without this, <Image src="https://xxx.supabase.co/...">
        // would be blocked by Next.js for security.
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        // Google profile avatars (from Google OAuth).
      },
    ],
  },

  // ── Experimental ──────────────────────────────────────
  experimental: {
    // serverActions is enabled by default in Next.js 15+
  },

  // ── Security Headers ──────────────────────────────────
  // Applied to every response. Each one closes a specific attack class:
  //
  //   X-Frame-Options: DENY        → clickjacking (nobody may <iframe> us;
  //                                  an attacker overlaying invisible buttons
  //                                  on a framed FitLog can't exist)
  //   X-Content-Type-Options       → MIME sniffing (browser must trust our
  //                                  Content-Type, not guess "this .txt
  //                                  looks like JavaScript, let me run it")
  //   Referrer-Policy              → don't leak full URLs (which may contain
  //                                  ?redirect= or slugs) to external sites
  //   Permissions-Policy           → we never use camera/mic/geolocation;
  //                                  saying so blocks any injected script
  //                                  from asking for them
  //
  //   Content-Security-Policy      → the parts that need no per-request
  //                                  nonce (see PAGE_CSP below)
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "Content-Security-Policy", value: PAGE_CSP },
        ],
      },
      // ── Service worker ──────────────────────────────────
      // no-store: a stale sw.js in the HTTP cache would keep phones on an old
      // worker. The narrow CSP limits what the worker script itself may load
      // (the page-wide CSP decision above is unaffected).
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
        ],
      },
    ];
  },
};

// Wrap with Sentry — only modifies the build process, not runtime
export default withSentryConfig(nextConfig, {
  // Suppress Sentry's noisy webpack logs during build
  silent: true,

  // Organization and project in Sentry dashboard
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,

  // Upload source maps so Sentry shows readable stack traces
  widenClientFileUpload: true,

  // Leave Sentry's own debug logging out of the bundle (replaces the
  // deprecated `disableLogger`).
  webpack: { treeshake: { removeDebugLogging: true } },
});
