"use client";

/**
 * Your Data Card (Settings)
 * ═════════════════════════
 *
 * "Download my data" — one JSON file with everything the app holds about the
 * signed-in user (GET /api/account/export) — plus the links to the Privacy
 * Policy and Terms, so both are one tap away from inside the app.
 *
 * WHY fetch() + a Blob INSTEAD OF A PLAIN <a download> LINK
 * ─────────────────────────────────────────────────────────
 * A link would save whatever the server answers, including a 429 or 401
 * error body, as "fitlog-export.json" — a file that looks like an export and
 * is not. Fetching first lets a failure be shown as a message.
 */

import { useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { apiFetch } from "@/lib/api/api-fetch";

function fileNameFrom(header: string | null): string {
  const match = header ? /filename="([^"]+)"/.exec(header) : null;
  return match?.[1] ?? "fitlog-export.json";
}

export function YourDataCard() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function handleDownload() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await apiFetch("/api/account/export", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Could not prepare your data. Please try again.");
      }

      // Reading the body to the end is what proves the stream finished: if
      // the server fails half-way, blob() rejects and nothing is saved.
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileNameFrom(res.headers.get("Content-Disposition"));
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      setMessage({ kind: "ok", text: "Your data has been downloaded." });
    } catch (err) {
      setMessage({
        kind: "error",
        text:
          err instanceof TypeError
            ? "The download did not finish. Check your connection and try again."
            : err instanceof Error
              ? err.message
              : "Could not prepare your data. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-surface rounded-2xl p-5 lg:p-6 border border-border space-y-3">
      <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider">
        Your data
      </h2>
      <p className="text-sm text-text-secondary leading-relaxed">
        Download everything FitLog holds about you as one file: your profile,
        workouts, meals, weight, goals, reports and the chat messages you sent.
      </p>

      <button
        type="button"
        id="settings-download-data"
        onClick={handleDownload}
        disabled={busy}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-border bg-background text-sm font-medium text-text-primary hover:border-border-hover transition-colors disabled:opacity-60"
      >
        <Download size={16} />
        {busy ? "Preparing..." : "Download my data"}
      </button>

      {message && (
        <p
          role="status"
          className={message.kind === "ok" ? "text-sm text-primary" : "text-sm text-red-400"}
        >
          {message.text}
        </p>
      )}

      <p className="text-xs text-text-muted leading-relaxed">
        To remove your account and data, use Delete account on this page. If
        you do not see it, write to the address in the{" "}
        <Link href="/privacy#contact" className="text-accent hover:underline">
          Privacy Policy
        </Link>
        . See also the{" "}
        <Link href="/terms" className="text-accent hover:underline">
          Terms
        </Link>
        .
      </p>
    </div>
  );
}
