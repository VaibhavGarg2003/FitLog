/**
 * Pending return path — survives signup, OAuth and onboarding
 * ═══════════════════════════════════════════════════════════
 *
 * A new person opens a friend's link — a buddy invite (/buddies/invite/<code>)
 * or a shared plan (/s/<slug>) — has no account, and goes through signup →
 * (email confirm / Google) → onboarding. Each hop used to drop the
 * destination, so they landed on /dashboard and the link was lost (Codex
 * review, 2026-10-09; the shared-plan case in the launch audit).
 *
 * The proxy remembers the path in a short-lived httpOnly cookie — when an
 * invite page is visited, or when /signup or /login is opened with
 * ?redirect=<one of these paths>. Onboarding completion returns it as `next`
 * and clears it. Only these exact path shapes are ever accepted, so the
 * cookie can't become an open redirect.
 */

export const PENDING_INVITE_COOKIE = "fitlog_pending_invite";
export const PENDING_INVITE_MAX_AGE = 60 * 60; // 1 hour

const INVITE_PATH = /^\/buddies\/invite\/[A-Za-z0-9_-]{22}$/;
// Share slugs are secrets.token_urlsafe(8) in Django: 11 URL-safe characters.
const SHARE_PATH = /^\/s\/[A-Za-z0-9_-]{8,32}$/;

export function isInvitePath(path: string): boolean {
  return INVITE_PATH.test(path);
}

/** A destination worth remembering through signup + onboarding. */
export function isReturnPath(path: string): boolean {
  return INVITE_PATH.test(path) || SHARE_PATH.test(path);
}

/** The stored path if it is a valid return path, otherwise null. */
export function pendingInvitePath(cookieValue: string | undefined): string | null {
  return cookieValue && isReturnPath(cookieValue) ? cookieValue : null;
}
