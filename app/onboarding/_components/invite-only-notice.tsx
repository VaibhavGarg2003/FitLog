"use client";

/**
 * Shown on /onboarding to a signed-in newcomer who is not on the beta invite
 * list. They can only sign out — the onboarding API would refuse them anyway.
 */

import { useState } from "react";
import { INVITE_ONLY_MESSAGE } from "@/lib/auth/invite-message";

export function InviteOnlyNotice() {
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    // A full page load, so no client state from the refused session survives.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- deliberate hard navigation after sign-out.
    window.location.assign("/login");
  }

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 bg-background">
      <div className="max-w-sm text-center space-y-4">
        <div className="text-4xl">✉️</div>
        <h1 className="text-xl font-bold">Invite only, for now</h1>
        <p className="text-text-secondary">{INVITE_ONLY_MESSAGE}</p>
        <button
          type="button"
          onClick={signOut}
          disabled={busy}
          className="w-full py-3 rounded-lg font-semibold bg-primary text-background hover:bg-primary-hover transition-colors disabled:opacity-50"
        >
          {busy ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </div>
  );
}
