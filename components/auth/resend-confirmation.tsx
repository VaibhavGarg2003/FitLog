"use client";

/**
 * "Didn't get the email?" — sends the confirmation link again.
 *
 * Has its own Turnstile widget because Turnstile tokens are single-use: the
 * one spent on signup or login cannot be reused here.
 */

import { useRef, useState } from "react";
import {
  TurnstileField,
  isTurnstileEnabled,
  type TurnstileFieldHandle,
} from "@/components/auth/turnstile-field";

export function ResendConfirmation({ email }: { email: string }) {
  const turnstileRef = useRef<TurnstileFieldHandle>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function resend() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/auth/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ...(captchaToken ? { captchaToken } : {}) }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      setMessage(res.ok ? (data.message ?? "Sent.") : (data.error ?? "Could not send. Try again."));
    } catch {
      setMessage("Could not send. Check your connection and try again.");
    } finally {
      turnstileRef.current?.reset();
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-accent hover:underline text-sm"
      >
        Didn&apos;t get the email? Send it again
      </button>
    );
  }

  return (
    <div className="space-y-3">
      <TurnstileField ref={turnstileRef} onToken={setCaptchaToken} />
      <button
        type="button"
        onClick={resend}
        disabled={busy || !email || (isTurnstileEnabled && !captchaToken)}
        className="w-full py-2.5 rounded-lg text-sm font-semibold border border-border hover:bg-surface-hover transition-colors disabled:opacity-50"
      >
        {busy ? "Sending..." : `Resend confirmation to ${email}`}
      </button>
      {message && (
        <p role="status" className="text-sm text-text-secondary">
          {message}
        </p>
      )}
    </div>
  );
}
