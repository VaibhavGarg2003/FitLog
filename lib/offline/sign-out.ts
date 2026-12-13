/**
 * Client-side sign-out that respects unsynced sets
 * ════════════════════════════════════════════════
 *
 * Used by every sign-out button (user menu, Settings). Queued sets live only on
 * this phone, so signing out must:
 *   1. warn if this user has sets that never reached the server — and if the
 *      queue can't even be read, say so rather than pretend there are none
 *   2. delete them ONLY if the user agreed AND the sign-out really happened —
 *      if the logout request failed, the session is still valid and the sets
 *      can still sync, so throwing them away would lose real data.
 *
 * Callers must pass the AUTHORITATIVE user id (the server layout's, via the
 * outbox provider or a server page prop) — not a profile query that may not
 * have loaded yet.
 *
 * After a confirmed sign-out the query cache and this account's browser drafts
 * are cleared, and other tabs are told to reload, so the next person on this
 * device gets a clean slate.
 */

import type { QueryClient } from "@tanstack/react-query";
import { getOutboxStore } from "./outbox-store";
import { announceAccountChange, clearAccountLocalData } from "@/lib/auth/account-local-data";

/** Number of this user's queued sets, or null if it couldn't be determined. */
export async function unsyncedSetCount(userId: string | null | undefined): Promise<number | null> {
  if (!userId) return null;
  try {
    return await getOutboxStore().countByUser(userId);
  } catch {
    return null;
  }
}

export function unsyncedWarning(count: number | null): string {
  if (count === null) {
    return "Couldn't check whether sets you logged are still waiting to sync on this phone. " +
      "Signing out may delete them. Sign out anyway?";
  }
  return count === 1
    ? "1 set you logged hasn't reached the server yet. Signing out deletes it from this phone. Sign out anyway?"
    : `${count} sets you logged haven't reached the server yet. Signing out deletes them from this phone. Sign out anyway?`;
}

export type SignOutResult = "signed-out" | "cancelled" | "failed";

/**
 * Sign out, clear this account's data from the browser, and tell other tabs.
 *
 *   "signed-out" — done; the caller navigates to /login.
 *   "cancelled"  — the user chose to keep their unsynced sets.
 *   "failed"     — FitLog couldn't be reached, so NOTHING changed and the
 *                  user has been told; the caller stays put. (This used to
 *                  report success while the session was still valid.)
 */
export async function signOutClient(
  userId: string | null | undefined,
  queryClient: QueryClient
): Promise<SignOutResult> {
  const unsynced = await unsyncedSetCount(userId);
  if (unsynced !== 0 && !window.confirm(unsyncedWarning(unsynced))) {
    return "cancelled";
  }

  let result: { ok?: boolean; revoked?: boolean } | null = null;
  try {
    const res = await fetch("/api/auth/logout", { method: "POST" });
    if (res.ok) result = await res.json().catch(() => ({ ok: true }));
  } catch {
    // Network failure: handled below.
  }

  if (!result?.ok) {
    window.alert(
      "Couldn't reach FitLog to sign you out, so you're still signed in. " +
        "Check your connection and try again."
    );
    return "failed";
  }

  if (unsynced !== 0 && userId) {
    try {
      await getOutboxStore().clearUser(userId);
    } catch {
      // Not a leak: records are keyed by user and only ever shown to or sent
      // for that user. But the user asked for them gone, so be honest.
      window.alert(
        "You're signed out, but this phone couldn't remove the unsynced sets. " +
          "They stay hidden and will sync if you sign in again."
      );
    }
  }

  clearAccountLocalData();
  queryClient.clear();
  announceAccountChange();

  if (result.revoked === false) {
    window.alert(
      "You're signed out on this device. FitLog's server couldn't end your other " +
        "sessions just now; if you used a shared device, sign in and out again later."
    );
  }
  return "signed-out";
}
