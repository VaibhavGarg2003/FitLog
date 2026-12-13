/**
 * Admin access — the owner's moderation and invite tools (/admin).
 *
 * ADMIN_USER_IDS (server env) is a comma-separated list of Supabase user ids.
 * An id, not an email: ids never change and cannot be claimed by signing up
 * with someone's address. Unset means nobody is an admin, and /admin 404s.
 */

export function isAdmin(userId: string | null | undefined): boolean {
  if (!userId) return false;
  const admins = (process.env.ADMIN_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return admins.includes(userId);
}
