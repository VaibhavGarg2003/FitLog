"use client";

/**
 * Reset Password — "choose a new password"
 * ════════════════════════════════════════
 *
 * Reached only through a reset email link: /auth/reset verifies the link,
 * signs the user in and grants ONE password change without the old password
 * (POST /api/auth/password/reset). Opened any other way, the server answers
 * RESET_EXPIRED and this page points to /forgot-password.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { PASSWORD_RULE_TEXT, passwordProblem } from "@/lib/auth/password-policy";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    if (password !== confirm) return setError("The two passwords don't match.");

    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
      if (!res.ok) {
        if (data.code === "RESET_EXPIRED" || res.status === 401) setExpired(true);
        setError(data.error ?? "Could not set the password. Please try again.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass = cn(
    "w-full pl-10 pr-4 py-3 rounded-lg",
    "bg-surface border border-border",
    "text-text-primary placeholder:text-text-muted",
    "focus:outline-none focus:border-accent transition-colors"
  );

  return (
    <div className="space-y-8">
      <div className="text-center space-y-2">
        <Lock className="mx-auto text-primary" size={40} />
        <h1 className="text-2xl font-bold font-[family-name:var(--font-outfit)]">
          Choose a new password
        </h1>
        <p className="text-text-secondary text-sm">{PASSWORD_RULE_TEXT}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="new-password" className="text-sm text-text-secondary">
            New password
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={18} aria-hidden />
            <input
              id="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
              className={inputClass}
            />
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="confirm-password" className="text-sm text-text-secondary">
            Type it again
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={18} aria-hidden />
            <input
              id="confirm-password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              autoComplete="new-password"
              className={inputClass}
            />
          </div>
        </div>

        {error && (
          <div role="alert" className="text-danger text-sm bg-danger/10 px-3 py-2 rounded-lg space-y-1">
            <p>{error}</p>
            {expired && (
              <Link href="/forgot-password" className="text-accent hover:underline">
                Get a new reset link
              </Link>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className={cn(
            "w-full py-3 rounded-lg font-semibold",
            "bg-primary text-background hover:bg-primary-hover transition-colors",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          {busy ? "Saving..." : "Save new password"}
        </button>
      </form>
    </div>
  );
}
