/**
 * Legal links — "Privacy · Terms"
 * ═══════════════════════════════
 *
 * One component for every place the two documents must be reachable from:
 * the landing page, the sign-in pages, Settings and public share pages.
 * A policy nobody can find does not count as a notice.
 *
 * Plain <Link>s, no client code: it renders inside server and client
 * components alike.
 */

import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav
      aria-label="Legal"
      className={cn("flex items-center justify-center gap-3 text-xs text-text-muted", className)}
    >
      <Link href="/privacy" className="hover:text-text-secondary hover:underline">
        Privacy Policy
      </Link>
      <span aria-hidden="true">·</span>
      <Link href="/terms" className="hover:text-text-secondary hover:underline">
        Terms
      </Link>
    </nav>
  );
}

/** The sentence under the sign-in buttons. Opens in the same tab on purpose:
 *  the form's typed state is short, and a new tab breaks installed PWAs. */
export function AgreementLine({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs text-text-muted text-center leading-relaxed", className)}>
      By continuing you agree to the{" "}
      <Link href="/terms" className="text-accent hover:underline">
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/privacy" className="text-accent hover:underline">
        Privacy Policy
      </Link>
      .
    </p>
  );
}
