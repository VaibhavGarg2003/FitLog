/**
 * Password Reset Grants — data access
 * ═══════════════════════════════════
 *
 * A grant is the server's memory that "this session was just opened from a
 * password-reset email". The reset form must spend one to set a new password
 * without typing the old one; without it, anyone holding a stolen session
 * cookie could skip the current-password check by calling the reset endpoint.
 *
 * Same shape as the chat WebSocket tickets: a random token goes to the
 * browser (httpOnly cookie), only its SHA-256 is stored, and spending it is
 * ONE conditional UPDATE, so a grant can never be used twice — not even by
 * two requests racing each other.
 */

import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/supabase/prisma";

/** How long the reset form stays usable after the email link is opened. */
export const RESET_GRANT_TTL_MS = 15 * 60 * 1000;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Create a grant for this user; returns the raw token for the cookie. */
export async function createPasswordResetGrant(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await prisma.passwordResetGrant.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + RESET_GRANT_TTL_MS),
    },
  });
  return token;
}

/**
 * Spend a grant. True only if the token belongs to this user, is unexpired
 * and has never been used — and in that case it is now used.
 */
export async function spendPasswordResetGrant(
  userId: string,
  token: string
): Promise<boolean> {
  const { count } = await prisma.passwordResetGrant.updateMany({
    where: {
      tokenHash: hashToken(token),
      userId,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: { usedAt: new Date() },
  });
  return count === 1;
}

/** Undo a spend when the password update itself failed, so the user can retry. */
export async function restorePasswordResetGrant(userId: string, token: string): Promise<void> {
  await prisma.passwordResetGrant.updateMany({
    where: { tokenHash: hashToken(token), userId, expiresAt: { gt: new Date() } },
    data: { usedAt: null },
  });
}

/** Retention: expired grants are useless (called by the daily retention job). */
export async function deleteExpiredPasswordResetGrants(cutoff: Date): Promise<number> {
  const { count } = await prisma.passwordResetGrant.deleteMany({
    where: { expiresAt: { lt: cutoff } },
  });
  return count;
}
