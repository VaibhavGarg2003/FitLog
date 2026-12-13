"use client";

/**
 * Last-resort error page — shown when the ROOT layout itself fails.
 * It replaces the whole document, so it brings its own <html>/<body> and
 * inline styles (global CSS is not loaded here). The error goes to Sentry.
 */

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

export default function GlobalError({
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
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#0b0f0c",
          color: "#f1f5f2",
          padding: 16,
        }}
      >
        <title>Something went wrong — FitLog</title>
        <main style={{ maxWidth: 360, textAlign: "center" }}>
          <h1 style={{ fontSize: 22 }}>Something went wrong</h1>
          <p style={{ color: "#b6c2ba" }}>
            FitLog hit an unexpected error. It has been reported. Your logged data is safe.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              marginTop: 12,
              padding: "12px 20px",
              borderRadius: 10,
              border: 0,
              background: "#22c55e",
              color: "#0b0f0c",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
