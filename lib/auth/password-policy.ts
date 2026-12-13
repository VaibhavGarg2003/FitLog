/**
 * Password Policy — one definition for every place a password is chosen
 * ═════════════════════════════════════════════════════════════════════
 *
 * Signup, "add a password", "change password" and "reset password" all
 * validate with `newPasswordSchema`, and every form shows the same rule, so
 * the browser and the server cannot drift apart.
 *
 * WHY THESE NUMBERS
 * - Minimum 12: length is what makes a password hard to guess. NIST
 *   SP 800-63B-4 asks for 15 when the password is the only factor; 12 is the
 *   owner's chosen balance for a fitness app, and it is ONE constant to raise.
 * - Maximum 72 bytes: Supabase stores passwords with bcrypt, which reads only
 *   the first 72 bytes. Accepting more would silently ignore the tail.
 * - No "must contain a symbol" rules: NIST advises against them; they push
 *   people towards predictable patterns like "Password1!".
 *
 * Existing accounts with shorter passwords can still log in — the rule only
 * applies when a password is set. Match it in Supabase → Auth → Providers →
 * Email → "Minimum password length" so direct API calls get the same rule.
 */

import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_BYTES = 72;

export const PASSWORD_RULE_TEXT = `At least ${PASSWORD_MIN_LENGTH} characters. A short sentence works well.`;

const utf8Bytes = (value: string) => new TextEncoder().encode(value).length;

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`)
  .refine((value) => utf8Bytes(value) <= PASSWORD_MAX_BYTES, {
    message: "Password is too long (72 bytes at most).",
  });

/** The first problem with a new password, or null when it is acceptable. */
export function passwordProblem(password: string): string | null {
  const result = newPasswordSchema.safeParse(password);
  return result.success ? null : (result.error.issues[0]?.message ?? "Invalid password.");
}
