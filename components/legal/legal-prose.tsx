/**
 * Legal prose — the building blocks of /privacy and /terms
 * ════════════════════════════════════════════════════════
 *
 * Server components only. The documents are plain text and must render with
 * no JavaScript at all (a crawler, a reviewer, an offline reader).
 */

import type { ReactNode } from "react";
import { LEGAL_EFFECTIVE_DATE, legalContactEmail } from "@/lib/legal/config";

export function LegalDocument({
  title,
  intro,
  children,
}: {
  title: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold font-[family-name:var(--font-outfit)] text-text-primary">
          {title}
        </h1>
        <p className="text-sm text-text-muted">Effective {LEGAL_EFFECTIVE_DATE}</p>
        <div className="text-text-secondary leading-relaxed space-y-3">{intro}</div>
      </header>
      {children}
    </article>
  );
}

export function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="space-y-3 scroll-mt-6">
      <h2 className="text-xl font-semibold font-[family-name:var(--font-outfit)] text-text-primary">
        {title}
      </h2>
      <div className="space-y-3 text-text-secondary leading-relaxed">{children}</div>
    </section>
  );
}

export function Bullets({ children }: { children: ReactNode }) {
  return <ul className="list-disc pl-5 space-y-1.5">{children}</ul>;
}

/** A callout for the few lines a reader must not miss. */
export function Callout({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-text-primary leading-relaxed">
      {children}
    </div>
  );
}

/**
 * The contact address, as a mailto link.
 *
 * Outside production a missing LEGAL_CONTACT_EMAIL shows a loud marker
 * instead of a blank; in production it cannot be missing (the build fails —
 * see legalContactEmail).
 */
export function ContactEmail() {
  const email = legalContactEmail();
  if (!email) {
    return (
      <strong className="text-danger">
        [contact email not configured: set LEGAL_CONTACT_EMAIL]
      </strong>
    );
  }
  return (
    <a href={`mailto:${email}`} className="text-accent hover:underline">
      {email}
    </a>
  );
}
