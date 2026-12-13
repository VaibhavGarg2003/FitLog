/**
 * Legal layout — /privacy and /terms
 * ══════════════════════════════════
 *
 * Public pages: no session check here, and neither path is in proxy.ts's
 * PROTECTED_ROUTES or AUTH_ROUTES, so signed-in and signed-out visitors both
 * reach them (the app links here from the sign-up form AND from Settings).
 *
 * A route group — "(legal)" is not part of the URL.
 */

import Link from "next/link";
import { Dumbbell } from "lucide-react";
import { APP_NAME } from "@/lib/utils/constants";
import { LegalLinks } from "@/components/legal/legal-links";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full min-h-dvh bg-background flex flex-col">
      <header className="w-full px-4 sm:px-6 py-4 border-b border-border">
        <Link
          href="/"
          className="inline-flex items-center gap-2 shrink-0 hover:opacity-90 transition-opacity"
        >
          <Dumbbell className="text-primary" size={24} />
          <span className="text-lg font-bold font-[family-name:var(--font-outfit)]">
            {APP_NAME}
          </span>
        </Link>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 lg:py-12">
        {children}
      </main>

      <footer className="py-6 border-t border-border space-y-2">
        <LegalLinks />
        <p className="text-center text-xs text-text-muted">
          © {new Date().getFullYear()} {APP_NAME}
        </p>
      </footer>
    </div>
  );
}
