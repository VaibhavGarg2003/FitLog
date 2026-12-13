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
 * The proxy checks this once for every /api request (proxy.ts). A positive
 * answer is cached briefly per server instance, so members pay for one
 * indexed lookup every few minutes, not per request. Negative answers are
 * never cached: someone who just finished onboarding is let in at once.
 */

import { isUserOnboarded } from "@/lib/repositories/profile.repository";

const MEMBER_CACHE_MS = 5 * 60 * 1000;
const MAX_CACHED = 5_000;
const members = new Map<string, number>(); // userId → cached until (ms)

export async function isMember(userId: string, now = Date.now()): Promise<boolean> {
  const cachedUntil = members.get(userId);
  if (cachedUntil !== undefined && cachedUntil > now) return true;

  const member = await isUserOnboarded(userId);
  if (member) {
    if (members.size >= MAX_CACHED) members.clear(); // bounded memory, simplest eviction
    members.set(userId, now + MEMBER_CACHE_MS);
  } else {
    members.delete(userId);
  }
  return member;
}

/** Forget a cached membership (account deleted on this instance). */
export function forgetMember(userId: string): void {
  members.delete(userId);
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
