/**
 * Forgot Password page — the form reads ?error from the URL, which needs a
 * Suspense boundary for static rendering (same pattern as the login page).
 */
import { Suspense } from "react";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse bg-surface rounded-lg" />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
