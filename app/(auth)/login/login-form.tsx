/**
 * Login Form — Client Component
 * ═════════════════════════════
 *
 * Auth goes through same-origin /api/auth/* (server). The browser never
 * calls Supabase Auth directly, so access tokens do not appear in a
 * client-visible JSON response body.
 */
"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Dumbbell, Mail, Lock, Globe } from "lucide-react";
import { APP_NAME } from "@/lib/utils/constants";
import { cn } from "@/lib/utils/cn";
import { safeRedirectPath } from "@/lib/utils/safe-redirect";
import {
  TurnstileField,
  isTurnstileEnabled,
  type TurnstileFieldHandle,
} from "@/components/auth/turnstile-field";
import { announceAccountChange } from "@/lib/auth/account-local-data";
import { INVITE_ONLY_MESSAGE } from "@/lib/auth/invite-message";
import { ResendConfirmation } from "@/components/auth/resend-confirmation";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const turnstileRef = useRef<TurnstileFieldHandle>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set when Supabase says the email was never confirmed: offer a new link.
  const [unconfirmed, setUnconfirmed] = useState(false);

  // Sanitized — ?redirect=//evil.com must never survive a successful login
  const redirectTo = safeRedirectPath(searchParams.get("redirect"));

  // Surface OAuth callback failures redirected here as ?error=...
  const urlError =
    searchParams.get("error") === "auth_failed"
      ? "Google sign-in didn't complete. Please try again."
      : searchParams.get("error") === "invite_only"
        ? INVITE_ONLY_MESSAGE
        : null;

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setUnconfirmed(false);

    if (isTurnstileEnabled && !captchaToken) {
      setError("Please complete the human verification.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          ...(captchaToken ? { captchaToken } : {}),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
      };

      if (!res.ok) {
        setUnconfirmed(data.code === "EMAIL_NOT_CONFIRMED");
        setError(data.error ?? "Invalid email or password");
        // Turnstile tokens are single-use — refresh after any failure.
        turnstileRef.current?.reset();
        setLoading(false);
        return;
      }

      // Session cookies are httpOnly — set by the API. Navigate into the app.
      // Other tabs may still show a previous account: have them reload.
      announceAccountChange();
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      turnstileRef.current?.reset();
      setLoading(false);
    }
  }

  function handleGoogleLogin() {
    setLoading(true);
    setError(null);
    // Same OAuth path as signup: Supabase auto-creates auth.users for new
    // Google accounts. Callback sends non-onboarded users to /onboarding.
    // Full navigation to server OAuth starter (no tokens in the browser).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- an API route that redirects off-site to Google OAuth; it needs a full document navigation, which router.push cannot do.
    window.location.href = `/api/auth/oauth?provider=google&redirect=${encodeURIComponent(redirectTo)}`;
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center space-y-2">
        <Dumbbell className="mx-auto text-primary" size={40} />
        <h1 className="text-2xl font-bold font-[family-name:var(--font-outfit)]">
          Welcome back
        </h1>
        <p className="text-text-secondary">Log in to {APP_NAME}</p>
      </div>

      {/* Google OAuth */}
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={loading}
        className={cn(
          "w-full flex items-center justify-center gap-3 py-3 px-4",
          "bg-surface border border-border rounded-lg",
          "hover:bg-surface-hover transition-colors",
          "disabled:opacity-50 disabled:cursor-not-allowed"
        )}
      >
        <Globe size={20} />
        <span className="font-medium">Continue with Google</span>
      </button>

      {/* Divider */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-border" />
        <span className="text-text-muted text-sm">or</span>
        <div className="flex-1 h-px bg-border" />
      </div>

      {/* Email/Password Form */}
      <form onSubmit={handleEmailLogin} className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="email" className="text-sm text-text-secondary">
            Email
          </label>
          <div className="relative">
            <Mail
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              size={18}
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
                "focus:outline-none focus:border-accent",
                "transition-colors"
              )}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <label htmlFor="password" className="text-sm text-text-secondary">
              Password
            </label>
            <Link href="/forgot-password" className="text-xs text-accent hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              size={18}
            />
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              autoComplete="current-password"
              className={cn(
                "w-full pl-10 pr-4 py-3 rounded-lg",
                "bg-surface border border-border",
                "text-text-primary placeholder:text-text-muted",
                "focus:outline-none focus:border-accent",
                "transition-colors"
              )}
            />
          </div>
        </div>

        <TurnstileField ref={turnstileRef} onToken={setCaptchaToken} />

        {(error || urlError) && (
          <div className="text-danger text-sm bg-danger/10 px-3 py-2 rounded-lg space-y-1">
            <p>{error ?? urlError}</p>
            {/* Generic, non-enumerating hint: we never confirm whether the
                email is Google-only, but we point the way if it is. */}
            {error && !unconfirmed && (
              <p className="text-text-muted text-xs">
                Signed up with Google? Use{" "}
                <span className="font-medium">Continue with Google</span> above.
              </p>
            )}
          </div>
        )}

        {unconfirmed && email && <ResendConfirmation email={email} />}

        <button
          type="submit"
          disabled={loading || (isTurnstileEnabled && !captchaToken)}
          className={cn(
            "w-full py-3 rounded-lg font-semibold",
            "bg-primary text-background",
            "hover:bg-primary-hover transition-colors",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      {/* Signup Link */}
      <p className="text-center text-text-secondary text-sm">
        Don&apos;t have an account?{" "}
        <Link
          // Keep where they were going (e.g. a shared plan) across to signup.
          href={
            searchParams.get("redirect")
              ? `/signup?redirect=${encodeURIComponent(redirectTo)}`
              : "/signup"
          }
          className="text-accent hover:underline"
        >
          Sign up
        </Link>
      </p>
    </div>
  );
}
