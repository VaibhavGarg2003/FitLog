"use client";

/**
 * Error page for anything below the root layout (every page keeps the app's
 * fonts and colours). The error goes to Sentry; the user gets a way forward.
 */

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="min-h-[60dvh] flex items-center justify-center px-4">
      <div className="max-w-sm text-center space-y-4">
        <h1 className="text-xl font-bold">Something went wrong</h1>
        <p className="text-text-secondary">
          This page hit an unexpected error. It has been reported, and your logged
          data is safe.
        </p>
        <div className="flex gap-2 justify-center">
          <button
            type="button"
            onClick={() => retry()}
            className="py-2.5 px-4 rounded-lg font-semibold bg-primary text-background hover:bg-primary-hover transition-colors"
          >
            Try again
          </button>
          <Link
            href="/dashboard"
            className="py-2.5 px-4 rounded-lg font-medium border border-border hover:bg-surface-hover transition-colors"
          >
            Go to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
