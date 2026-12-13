/**
 * Signup page — the form reads ?redirect from the URL, which needs a
 * Suspense boundary for static rendering (same pattern as the login page).
 */
import { Suspense } from "react";
import { SignupForm } from "./signup-form";

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-surface rounded-lg" />}>
      <SignupForm />
    </Suspense>
  );
}
