/**
 * Beta Access — who may create a FitLog account
 * ═════════════════════════════════════════════
 *
 * SIGNUP_MODE (server env):
 *   "invite" — only addresses on the beta invite list can join.
 *   "open"   — anyone can join.
 * Unset means "invite" in production (a forgotten variable must not open the
 * doors) and "open" in development (so local test accounts just work).
 *
 * WHERE IT IS ENFORCED — all three ways an account can come into being:
 *   1. POST /api/auth/signup   — refused before Supabase creates anything.
 *   2. /auth/callback (Google) — Google creates the auth user before we see
 *      it, so an uninvited new user is signed straight back out.
 *   3. POST /api/onboarding    — the backstop. Someone who signs up through
 *      Supabase's public API directly (bypassing our routes) still gets an
 *      auth user, but no FitLog account: every feature needs onboarding.
 *
 * Existing members (finished onboarding) are never affected, invite or not.
 */

import { isUserOnboarded } from "@/lib/repositories/profile.repository";
import { isEmailInvited } from "@/lib/repositories/beta-invite.repository";

export type SignupMode = "open" | "invite";

export function signupMode(): SignupMode {
  const configured = process.env.SIGNUP_MODE?.trim().toLowerCase();
  if (configured === "open" || configured === "invite") return configured;
  return process.env.NODE_ENV === "production" ? "invite" : "open";
}

export { INVITE_ONLY_MESSAGE } from "./invite-message";

/** May this email address create a new account? */
export async function mayCreateAccount(email: string): Promise<boolean> {
  if (signupMode() === "open") return true;
  return isEmailInvited(email);
}

/** May this signed-in user use FitLog? Members always may; newcomers need an invite. */
export async function mayJoin(user: { id: string; email?: string | null }): Promise<boolean> {
  if (signupMode() === "open") return true;
  if (await isUserOnboarded(user.id)) return true;
  return user.email ? isEmailInvited(user.email) : false;
}
