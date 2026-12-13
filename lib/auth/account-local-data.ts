/**
 * Account-owned data kept in this browser, and telling other tabs about
 * account changes.
 *
 * WHAT IS CLEARED ON LOGOUT / ACCOUNT DELETION (launch audit N11):
 *   • the AI workout draft (workout text + review, in localStorage)
 *   • onboarding progress (name, body stats, in localStorage)
 *   • the in-memory query cache (done by the caller, which owns it)
 * NOT cleared here: the offline set queue — sign-out handles it separately,
 * because those sets are real workouts that may still need to sync
 * (lib/offline/sign-out.ts).
 */

import { useWorkoutDraftStore, WORKOUT_DRAFT_STORAGE_KEY } from "@/stores/workout-draft-store";
import { ONBOARDING_STORAGE_KEY } from "@/stores/onboarding-store";

const ACCOUNT_CHANNEL = "fitlog:account";

/** Remove this account's drafts from the browser. Never throws. */
export function clearAccountLocalData(): void {
  useWorkoutDraftStore.getState().clear();
  for (const key of [WORKOUT_DRAFT_STORAGE_KEY, ONBOARDING_STORAGE_KEY]) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage blocked (private mode, policy): nothing was stored either.
    }
  }
}

/** Tell every other open tab that the signed-in account changed. */
export function announceAccountChange(): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(ACCOUNT_CHANNEL);
  channel.postMessage("changed");
  channel.close();
}

/** Run `onChange` when another tab announces an account change. Returns cleanup. */
export function onAccountChange(onChange: () => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(ACCOUNT_CHANNEL);
  channel.onmessage = () => onChange();
  return () => channel.close();
}
