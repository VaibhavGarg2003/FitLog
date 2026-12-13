/**
 * Signup Page
 * ═══════════
 * Server-side signup via /api/auth/signup — tokens never returned to the browser.
 */
"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Dumbbell, Mail, Lock, Globe } from "lucide-react";
import { APP_NAME } from "@/lib/utils/constants";
import { cn } from "@/lib/utils/cn";
import {
  TurnstileField,
  isTurnstileEnabled,
  type TurnstileFieldHandle,
} from "@/components/auth/turnstile-field";
import { announceAccountChange } from "@/lib/auth/account-local-data";
import { ResendConfirmation } from "@/components/auth/resend-confirmation";
import { PASSWORD_MIN_LENGTH, PASSWORD_RULE_TEXT, passwordProblem } from "@/lib/auth/password-policy";
import { safeRedirectPath } from "@/lib/utils/safe-redirect";

export function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Where the visitor was heading (e.g. a shared plan). New accounts finish
  // onboarding first; the proxy remembers the path in a cookie for afterwards.
  const redirectParam = searchParams.get("redirect");
  const redirectTo = redirectParam ? safeRedirectPath(redirectParam) : null;
  const turnstileRef = useRef<TurnstileFieldHandle>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [accountExists, setAccountExists] = useState(false);
  const [inviteOnly, setInviteOnly] = useState<string | null>(null);

  async function handleEmailSignup(e: React.FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(password);
    if (problem) {
      setError(problem);
      return;
    }
    setLoading(true);
    setError(null);

    if (isTurnstileEnabled && !captchaToken) {
      setError("Please complete the human verification.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/signup", {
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
        needsConfirmation?: boolean;
      };

      // Email already registered (possibly via Google) — don't show the
      // "check your email" dead end; guide them to log in / use Google.
      if (data.code === "INVITE_ONLY") {
        setInviteOnly(data.error ?? "FitLog is invite-only for now.");
        setLoading(false);
        return;
      }

      if (data.code === "ACCOUNT_EXISTS") {
        setAccountExists(true);
        setLoading(false);
        return;
      }

      if (!res.ok) {
        setError(data.error ?? "Could not create account");
        turnstileRef.current?.reset();
        setLoading(false);
        return;
      }

      // Auto-confirm projects get a session cookie immediately → onboarding
      if (data.needsConfirmation === false) {
        // Other tabs may still show a previous account: have them reload.
        announceAccountChange();
        router.push("/onboarding");
        router.refresh();
        return;
      }

      setSuccess(true);
      setLoading(false);
    } catch {
      setError("Something went wrong. Please try again.");
      turnstileRef.current?.reset();
      setLoading(false);
    }
  }

  function handleGoogleSignup() {
    setLoading(true);
    // Existing members land on `redirectTo`; brand-new accounts are sent to
    // onboarding by the callback regardless.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- an API route that redirects off-site to Google OAuth; it needs a full document navigation, which router.push cannot do.
    window.location.href =
      "/api/auth/oauth?provider=google&redirect=" +
      encodeURIComponent(redirectTo ?? "/onboarding");
  }

  const loginHref = redirectTo
    ? `/login?redirect=${encodeURIComponent(redirectTo)}`
    : "/login";

  if (inviteOnly) {
    return (
      <div className="text-center space-y-4">
        <div className="text-4xl">✉️</div>
        <h2 className="text-xl font-bold">Invite only, for now</h2>
        <p className="text-text-secondary">{inviteOnly}</p>
        <Link href={loginHref} className="block text-accent hover:underline text-sm">
          Already a member? Log in
        </Link>
      </div>
    );
  }

  if (accountExists) {
    return (
      <div className="text-center space-y-4">
        <div className="text-4xl">👋</div>
        <h2 className="text-xl font-bold">You already have an account</h2>
        <p className="text-text-secondary">
          <strong>{email}</strong> is already registered. Log in instead — if you
          first signed up with Google, use that button.
        </p>
        <button
          type="button"
          onClick={handleGoogleSignup}
          className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-surface border border-border rounded-lg hover:bg-surface-hover transition-colors"
        >
          <Globe size={20} />
          <span className="font-medium">Continue with Google</span>
        </button>
        <Link
          href="/login"
          className="block w-full py-3 rounded-lg font-semibold bg-primary text-background hover:bg-primary-hover transition-colors"
        >
          Go to login
        </Link>
      </div>
    );
  }

  if (success) {
    return (
      <div className="text-center space-y-4">
        <div className="text-4xl">📧</div>
        <h2 className="text-xl font-bold">Check your email</h2>
        <p className="text-text-secondary">
          We sent a confirmation link to <strong>{email}</strong>.
          Click it to activate your account.
        </p>
        <ResendConfirmation email={email} />
        <Link href="/login" className="text-accent hover:underline text-sm">
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="text-center space-y-2">
        <Dumbbell className="mx-auto text-primary" size={40} />
        <h1 className="text-2xl font-bold font-[family-name:var(--font-outfit)]">
          Create your account
        </h1>
        <p className="text-text-secondary">Start tracking with {APP_NAME}</p>
      </div>

      <button
        type="button"
        onClick={handleGoogleSignup}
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

      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-border" />
        <span className="text-text-muted text-sm">or</span>
        <div className="flex-1 h-px bg-border" />
      </div>

      <form onSubmit={handleEmailSignup} className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="signup-email" className="text-sm text-text-secondary">Email</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={18} />
            <input
              id="signup-email"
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

        <div className="space-y-2">
          <label htmlFor="signup-password" className="text-sm text-text-secondary">Password</label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={18} />
            <input
              id="signup-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`}
              required
              minLength={PASSWORD_MIN_LENGTH}
              aria-describedby="signup-password-rule"
              autoComplete="new-password"
              className={cn(
                "w-full pl-10 pr-4 py-3 rounded-lg",
                "bg-surface border border-border",
                "text-text-primary placeholder:text-text-muted",
                "focus:outline-none focus:border-accent transition-colors"
              )}
            />
          </div>
        </div>

        <p id="signup-password-rule" className="text-xs text-text-muted -mt-2">
          {PASSWORD_RULE_TEXT}
        </p>

        <TurnstileField ref={turnstileRef} onToken={setCaptchaToken} />

        {error && (
          <p className="text-danger text-sm bg-danger/10 px-3 py-2 rounded-lg">
            {error}
          </p>
        )}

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
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="text-center text-text-secondary text-sm">
        Already have an account?{" "}
        <Link href={loginHref} className="text-accent hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
