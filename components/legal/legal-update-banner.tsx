"use client";

/**
 * Legal Update Banner — "please read and agree"
 * ═════════════════════════════════════════════
 *
 * Rendered by the signed-in app shell when the version the user agreed to is
 * not the current LEGAL_VERSION. Two audiences:
 *
 *   • accounts created before the Terms and Privacy Policy existed
 *     (agreedVersion === null), and
 *   • everyone, again, after the documents change in substance.
 *
 * WHY A BANNER AND NOT A BLOCKING WALL
 * ────────────────────────────────────
 * Someone mid-workout in a gym must still be able to log the set. The banner
 * stays until they agree, on every page, but never stands between a user and
 * their own data.
 *
 * The version shown is sent back with the click, so the server can refuse to
 * record agreement to a document that changed while this tab was open.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MIN_AGE } from "@/lib/legal/config";
import { apiFetch } from "@/lib/api/api-fetch";

export function LegalUpdateBanner({
  currentVersion,
  agreedVersion,
}: {
  currentVersion: string;
  agreedVersion: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (done) return null;

  async function handleAgree() {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch("/api/account/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: currentVersion }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Could not save. Please try again.");
      }
      setDone(true);
      // Re-run the server layout so the banner is gone on the next page too.
      router.refresh();
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "You appear to be offline. Try again when you are connected."
          : err instanceof Error
            ? err.message
            : "Could not save. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="region"
      aria-label="Terms and Privacy Policy"
      className="w-full border-b border-border bg-surface px-4 sm:px-6 lg:px-8 xl:px-10 py-3"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text-secondary leading-relaxed">
          {agreedVersion === null
            ? "FitLog now has Terms and a Privacy Policy. "
            : "The Terms and Privacy Policy have changed. "}
          Please read the{" "}
          <Link href="/terms" className="text-accent hover:underline">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-accent hover:underline">
            Privacy Policy
          </Link>
          . They cover how your health and fitness details are stored and used,
          and that the app is for people aged {MIN_AGE} and over.
        </p>
        <button
          type="button"
          onClick={handleAgree}
          disabled={busy}
          className="shrink-0 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-background hover:bg-primary/90 transition-colors disabled:opacity-60"
        >
          {busy ? "Saving..." : "I agree"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  );
}
