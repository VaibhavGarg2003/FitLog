"use client";

/**
 * Forgot Password — form (client)
 * ═══════════════════════════════
 *
 * Asks for an email and sends a reset link (POST /api/auth/password/forgot).
 * The answer never says whether the address has an account.
 * /auth/reset sends people back here with ?error=link_expired when a link
 * is stale or already used.
 */

import { useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { KeyRound, Mail } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  TurnstileField,
  isTurnstileEnabled,
  type TurnstileFieldHandle,
} from "@/components/auth/turnstile-field";

export function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const turnstileRef = useRef<TurnstileFieldHandle>(null);
  const [email, setEmail] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const linkExpired = searchParams.get("error") === "link_expired";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ...(captchaToken ? { captchaToken } : {}) }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not send the email. Please try again.");
        turnstileRef.current?.reset();
        return;
      }
      setSent(data.message ?? "Check your inbox for a reset link.");
    } catch {
      setError("Something went wrong. Please try again.");
      turnstileRef.current?.reset();
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="text-center space-y-4">
        <div className="text-4xl">📧</div>
        <h1 className="text-xl font-bold">Check your email</h1>
        <p className="text-text-secondary">{sent}</p>
        <p className="text-text-muted text-sm">
          Open the link on this device for the smoothest reset. It works for 1 hour.
        </p>
        <Link href="/login" className="text-accent hover:underline text-sm">
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="text-center space-y-2">
        <KeyRound className="mx-auto text-primary" size={40} />
        <h1 className="text-2xl font-bold font-[family-name:var(--font-outfit)]">
          Forgot your password?
        </h1>
        <p className="text-text-secondary">
          Enter your email and we&apos;ll send you a link to choose a new one.
        </p>
      </div>

      {linkExpired && (
        <p role="alert" className="text-danger text-sm bg-danger/10 px-3 py-2 rounded-lg">
          That reset link has expired or was already used. Ask for a new one below.
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="email" className="text-sm text-text-secondary">
            Email
          </label>
          <div className="relative">
            <Mail
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              size={18}
              aria-hidden
            />
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
              className={cn(
                "w-full pl-10 pr-4 py-3 rounded-lg",
                "bg-surface border border-border",
                "text-text-primary placeholder:text-text-muted",
                "focus:outline-none focus:border-accent transition-colors"
              )}
            />
          </div>
        </div>

        <TurnstileField ref={turnstileRef} onToken={setCaptchaToken} />

        {error && (
          <p role="alert" className="text-danger text-sm bg-danger/10 px-3 py-2 rounded-lg">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || (isTurnstileEnabled && !captchaToken)}
          className={cn(
            "w-full py-3 rounded-lg font-semibold",
            "bg-primary text-background hover:bg-primary-hover transition-colors",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          {busy ? "Sending..." : "Send reset link"}
        </button>
      </form>

      <p className="text-center text-text-secondary text-sm">
        Remembered it?{" "}
        <Link href="/login" className="text-accent hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
