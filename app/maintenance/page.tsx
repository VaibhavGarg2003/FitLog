/**
 * Shown for every signed-in page while MAINTENANCE_MODE is on (proxy.ts).
 * Static on purpose: it must not read or write the database being restored.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { Wrench } from "lucide-react";

export const metadata: Metadata = { title: "Under maintenance", robots: { index: false } };

export default function MaintenancePage() {
  return (
    <div className="min-h-dvh flex items-center justify-center px-4 bg-background">
      <div className="max-w-sm text-center space-y-4">
        <Wrench className="mx-auto text-primary" size={40} aria-hidden />
        <h1 className="text-xl font-bold">FitLog is under maintenance</h1>
        <p className="text-text-secondary">
          We&apos;re working on the app and will be back shortly. Nothing you logged
          is lost.
        </p>
        <Link href="/" className="text-accent hover:underline text-sm">
          Back to the home page
        </Link>
      </div>
    </div>
  );
}
