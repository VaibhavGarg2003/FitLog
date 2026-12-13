/**
 * The cookie that carries a password-reset grant (see
 * lib/repositories/password-reset.repository.ts).
 *
 * Scoped to /api/auth/password so no other request ever carries it, httpOnly
 * so page scripts cannot read it, SameSite=Strict because only our own reset
 * form (same site) ever needs to send it.
 */

import { RESET_GRANT_TTL_MS } from "@/lib/repositories/password-reset.repository";

export const RESET_GRANT_COOKIE = "fitlog_pw_reset";

export const resetGrantCookieOptions = {
  path: "/api/auth/password",
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: RESET_GRANT_TTL_MS / 1000,
};
