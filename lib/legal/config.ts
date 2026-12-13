/**
 * Legal configuration — one source of truth
 * ═════════════════════════════════════════
 *
 * The Privacy Policy, the Terms, the consent checkbox, the "we updated our
 * terms" banner, security.txt and the age rule all read from this file, so
 * the documents and the behaviour cannot drift apart.
 *
 * WHEN TO BUMP LEGAL_VERSION
 * ──────────────────────────
 * Whenever the Terms or the Privacy Policy change in substance (a new data
 * use, a new provider, a changed retention period). Bumping it makes every
 * signed-in user see the notice banner again until they agree. Fixing a typo
 * does not need a bump.
 */

/** Version of the Terms + Privacy Policy a user agrees to. A calendar day. */
export const LEGAL_VERSION = "2026-12-13";

/** The version written out for people, derived so the two can never disagree. */
export const LEGAL_EFFECTIVE_DATE = new Date(`${LEGAL_VERSION}T00:00:00Z`).toLocaleDateString(
  "en-GB",
  { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }
);

/**
 * Minimum age to use the app.
 *
 * WHY 18 (not 13): India's Digital Personal Data Protection Act treats anyone
 * under 18 as a child and requires verifiable parental consent, which this
 * app has no way to collect. The AI providers' terms are also 18+.
 */
export const MIN_AGE = 18;
export const MAX_AGE = 120;

/** Who runs the service. An individual, not a company. */
export const OPERATOR_NAME = "Vaibhav Garg";
export const OPERATOR_COUNTRY = "India";

export const REPO_URL = "https://github.com/VaibhavGarg2003/FitLog";

const EMAIL_PATTERN = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/**
 * The public address for privacy requests, complaints and security reports.
 *
 * Read from LEGAL_CONTACT_EMAIL (server-only) so the address is never
 * hard-coded in a public repository.
 *
 * FAILS CLOSED IN PRODUCTION: a privacy policy with no way to reach the
 * operator is not a privacy policy. On a Vercel production build a missing or
 * malformed address throws, which fails the build and leaves the previous
 * deployment live. Everywhere else (local, CI, previews) it returns null and
 * the pages show a visible "not configured" marker instead.
 */
export function legalContactEmail(
  env: Record<string, string | undefined> = process.env
): string | null {
  const email = env.LEGAL_CONTACT_EMAIL?.trim() ?? "";
  if (EMAIL_PATTERN.test(email)) return email;

  if (env.VERCEL_ENV === "production") {
    throw new Error(
      "LEGAL_CONTACT_EMAIL is missing or not an email address. Set it in the " +
        "Vercel project (Production) before deploying: the Privacy Policy, " +
        "Terms and security.txt must show a working contact."
    );
  }
  return null;
}

/** AI providers a user's text can be sent to. Order = the fallback chain. */
export const AI_PROVIDERS = ["Google Gemini", "Groq", "OpenRouter"] as const;

export interface ServiceProvider {
  name: string;
  purpose: string;
  /** What personal data reaches them. */
  data: string;
  location: string;
}

/**
 * Every outside company that handles personal data for the app.
 *
 * KEEP THIS HONEST: add a row in the same pull request that adds a provider,
 * and bump LEGAL_VERSION. A provider that is only planned does not belong
 * here (for example a separate email-delivery service — add it when it is
 * actually switched on).
 */
export const SERVICE_PROVIDERS: readonly ServiceProvider[] = [
  {
    name: "Supabase",
    purpose: "Database, sign-in and account emails",
    data: "Everything you store in the app; your email and hashed password; sign-in logs including IP address",
    location: "Australia (Sydney)",
  },
  {
    name: "Vercel",
    purpose: "Runs the website and its API",
    data: "Every request passes through it; short-lived request logs including IP address",
    location: "Australia (Sydney) and a global network",
  },
  {
    name: "Render",
    purpose: "Runs the sharing and live-chat service",
    data: "Shared workout plans; live-chat connection signals",
    location: "Singapore",
  },
  {
    name: "Google (sign-in)",
    purpose: "“Continue with Google”, if you choose it",
    data: "Google tells us your name, email and profile picture",
    location: "United States and other countries",
  },
  {
    name: "Google Gemini, Groq and OpenRouter",
    purpose: "AI features: reading a typed meal or workout, writing coach reports",
    data: "The text you type into an AI box, or a summary of your period for a report. Not your name or email",
    location: "United States and other countries",
  },
  {
    name: "Upstash",
    purpose: "Rate limiting (stops abuse of the AI features)",
    data: "Your account ID and request counts",
    location: "United States or the nearest region",
  },
  {
    name: "Sentry",
    purpose: "Error reports, so bugs can be fixed",
    data: "Technical details of a crash: the page, the error, browser type, IP address",
    location: "United States or European Union",
  },
  {
    name: "Cloudflare Turnstile",
    purpose: "Checks that a sign-up or sign-in comes from a person, not a bot",
    data: "Browser and device signals, IP address",
    location: "Global network",
  },
];

export interface RetentionRule {
  data: string;
  kept: string;
}

/**
 * How long chat messages and user reports are kept. The nightly clean-up job
 * (lib/services/chat-retention.service.ts) deletes by these same constants,
 * so the Privacy Policy and the job cannot disagree.
 */
export const CHAT_MESSAGE_RETENTION_DAYS = 90;
/**
 * Reports are kept until the owner has reviewed them, then this many days
 * after the review — the period India's IT Rules 2021, rule 3(1)(g), ask
 * platforms to preserve records of removed content.
 */
export const CHAT_REPORT_RETENTION_DAYS = 180;
/**
 * After an account is deleted, its registration details (email, name, sign-up
 * date) are kept this long — India's IT Rules 2021, rule 3(1)(h) — and then
 * deleted by the nightly job. Everything else is deleted at once.
 */
export const ACCOUNT_RECORD_RETENTION_DAYS = 180;

/** How long the nightly encrypted database backups are kept (B5). */
export const BACKUP_RETENTION_DAYS = 14;

export const RETENTION_RULES: readonly RetentionRule[] = [
  {
    data: "Your account, profile, workouts, meals, weight, goals, templates and coach reports",
    kept: "Until you delete them or delete your account",
  },
  {
    data: "Your email, name and sign-up date, after you delete your account",
    kept: `${ACCOUNT_RECORD_RETENTION_DAYS} days (required by India's IT Rules), then deleted automatically`,
  },
  {
    data: "Chat messages",
    kept: `${CHAT_MESSAGE_RETENTION_DAYS} days, then deleted automatically`,
  },
  {
    data: "Reports you make about another user (with a copy of the reported message)",
    kept: `Until reviewed, then ${CHAT_REPORT_RETENTION_DAYS} days, then deleted automatically (longer only if needed for a legal claim or a request from the authorities)`,
  },
  {
    data: "Shared workout links",
    kept: "Until they expire, you revoke them, or you delete your account",
  },
  {
    data: "Rate-limit counters",
    kept: "Up to 30 days",
  },
  {
    data: "Encrypted backups of the database",
    kept: `${BACKUP_RETENTION_DAYS} days, then deleted automatically`,
  },
  {
    data: "Error reports and server logs",
    kept: "Up to 90 days, set by the provider",
  },
  {
    data: "Drafts and unsynced sets saved in your browser",
    kept: "On your device until they sync or you clear the site’s data",
  },
];
