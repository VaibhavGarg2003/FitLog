/**
 * Apply a new password to the signed-in account — shared by "change
 * password" (Settings) and "reset password" (from the email link).
 *
 * After a successful change every OTHER session is signed out: if someone
 * else had a copy of the old password or a stolen session, a password change
 * is exactly when the owner expects them to lose access. This device stays
 * signed in.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

type Result = { ok: true } | { ok: false; status: number; error: string };

export async function applyNewPassword(
  supabase: SupabaseClient,
  password: string,
  /**
   * The current password, for an ordinary change. Sent to Supabase too, so
   * that with "Require current password" switched on in the Auth settings,
   * Supabase ITSELF refuses a change without it — someone holding a stolen
   * session token cannot skip FitLog's check by calling Supabase directly.
   * Omitted for a first password and for a reset from an email link.
   */
  currentPassword?: string
): Promise<Result> {
  const { error } = await supabase.auth.updateUser(
    currentPassword ? { password, current_password: currentPassword } : { password }
  );

  if (error) {
    switch (error.code) {
      case "same_password":
        return { ok: false, status: 400, error: "Choose a password you haven't used here before." };
      case "weak_password":
        return { ok: false, status: 400, error: "That password is too easy to guess. Try a longer one." };
      // With "Require current password" on, Supabase re-checks it itself.
      case "invalid_credentials":
        return { ok: false, status: 403, error: "Current password is incorrect." };
      case "reauthentication_needed":
        return {
          ok: false,
          status: 403,
          error: "For your security, log out, log back in, and then change your password.",
        };
      default:
        return { ok: false, status: 500, error: "Could not update the password. Please try again." };
    }
  }

  // Best effort: the password HAS changed even if this call fails.
  await supabase.auth.signOut({ scope: "others" }).catch(() => {});
  return { ok: true };
}
