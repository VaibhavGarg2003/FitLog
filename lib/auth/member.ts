/**
 * Members — who may use FitLog's business APIs
 * ════════════════════════════════════════════
 *
 * A Supabase account alone is not a FitLog membership. Supabase's public API
 * lets anyone create an auth user without our signup route (so without the
 * invite check), and such a user could otherwise call the AI parsers and
 * burn the AI budget without an invite, an age check or accepted terms
 * (Codex review, launch round 1). A MEMBER is someone who finished
 * onboarding — which is where the invite, the 18+ rule and legal consent
 * are enforced.
 *
 * The proxy checks this once for every /api request (proxy.ts) with one
 * primary-key lookup. Deliberately NOT cached: a cache in one server instance
 * cannot be invalidated from another, so a deleted account could keep using
 * the APIs for the cache's lifetime (Codex review, launch round 2).
 */

import { isUserOnboarded } from "@/lib/repositories/profile.repository";

export async function isMember(userId: string): Promise<boolean> {
  return isUserOnboarded(userId);
}

/**
 * API paths a signed-in NON-member may still use: signing in and out,
 * finishing onboarding, deleting or exporting their account, and the
 * secret-protected machine endpoints.
 */
const OPEN_TO_NON_MEMBERS = [
  "/api/auth/",
  "/api/onboarding",
  "/api/account",
  "/api/health",
  "/api/chat/retention",
];

export function apiNeedsMembership(pathname: string): boolean {
  return !OPEN_TO_NON_MEMBERS.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
}
