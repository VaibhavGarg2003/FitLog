/**
 * 404 page — for unknown URLs, and for pages that call notFound() (e.g.
 * /admin for anyone who is not an admin).
 */

import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found — FitLog", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="min-h-dvh flex items-center justify-center px-4 bg-background">
      <div className="max-w-sm text-center space-y-4">
        <p className="text-5xl font-bold text-primary">404</p>
        <h1 className="text-xl font-bold">This page doesn&apos;t exist</h1>
        <p className="text-text-secondary">The link may be old or mistyped.</p>
        <Link
          href="/"
          className="inline-block py-2.5 px-4 rounded-lg font-semibold bg-primary text-background hover:bg-primary-hover transition-colors"
        >
          Go to FitLog
        </Link>
      </div>
    </div>
  );
}
