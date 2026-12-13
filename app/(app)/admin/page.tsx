/**
 * Admin — the owner's moderation queue and beta invite list
 * ═════════════════════════════════════════════════════════
 *
 * Only for ids in ADMIN_USER_IDS (lib/auth/admin.ts); everyone else gets a
 * 404, so the page does not even appear to exist.
 *
 * Reports: open ones first, oldest first. The Terms promise a complaint is
 * acknowledged within 24 hours and resolved within 7 days; the nightly job
 * fails (and GitHub emails the owner) when one waits longer than 24 hours.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAuthUserId } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth/admin";
import { signupMode } from "@/lib/auth/beta-access";
import { listReportsForReview } from "@/lib/repositories/social.repository";
import { listBetaInvites } from "@/lib/repositories/beta-invite.repository";
import { ReportReviewForm } from "./_components/report-review-form";
import { InviteManager } from "./_components/invite-manager";
import { LegalHoldButton } from "./_components/legal-hold-button";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

const REASON_LABEL = {
  SPAM: "Spam",
  HARASSMENT: "Harassment",
  INAPPROPRIATE: "Inappropriate",
  OTHER: "Other",
} as const;

export default async function AdminPage() {
  const userId = await getAuthUserId();
  if (!isAdmin(userId)) notFound();

  const [reports, invites] = await Promise.all([listReportsForReview(), listBetaInvites()]);
  const open = reports.filter((r) => r.status === "OPEN");
  const reviewed = reports.filter((r) => r.status === "REVIEWED");

  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="text-2xl lg:text-3xl font-bold font-[family-name:var(--font-outfit)]">
        Admin
      </h1>

      <section className="bg-surface rounded-2xl p-5 border border-border space-y-4">
        <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider">
          Reports waiting ({open.length})
        </h2>
        {open.length === 0 && <p className="text-sm text-text-muted">Nothing to review.</p>}
        {open.map((report) => (
          <article key={report.id} className="border border-border rounded-xl p-4 space-y-2">
            <p className="text-sm">
              <span className="font-semibold">{REASON_LABEL[report.reason]}</span>
              {" · "}
              {report.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
            </p>
            <p className="text-xs text-text-muted">
              From {report.reporter?.name ?? "a deleted account"} about{" "}
              {report.reportedUser?.name ?? "a deleted account"}
              {report.reportedUser && ` (${report.reportedUser.id})`}
            </p>
            {report.details && <p className="text-sm">“{report.details}”</p>}
            {report.evidence && (
              <blockquote className="text-sm border-l-2 border-border pl-3 text-text-secondary whitespace-pre-wrap">
                {report.evidence}
              </blockquote>
            )}
            <ReportReviewForm reportId={report.id} />
            <LegalHoldButton reportId={report.id} held={report.legalHold} />
          </article>
        ))}
      </section>

      {reviewed.length > 0 && (
        <section className="bg-surface rounded-2xl p-5 border border-border space-y-3">
          <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider">
            Recently reviewed
          </h2>
          <ul className="space-y-2">
            {reviewed.map((report) => (
              <li key={report.id} className="text-sm">
                <span className="font-semibold">{REASON_LABEL[report.reason]}</span>
                {" — "}
                {report.resolution}
                <span className="text-text-muted">
                  {" "}
                  ({report.reviewedAt?.toLocaleDateString("en-IN")})
                </span>{" "}
                {report.legalHold && <strong className="text-text-primary">· on hold </strong>}
                <LegalHoldButton reportId={report.id} held={report.legalHold} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="bg-surface rounded-2xl p-5 border border-border space-y-3">
        <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider">
          Beta invites ({invites.length})
        </h2>
        <p className="text-sm text-text-muted">
          Signup is <strong className="text-text-primary">{signupMode()}</strong>
          {signupMode() === "invite"
            ? ": only these addresses can create an account."
            : ": anyone can create an account (SIGNUP_MODE=open)."}
        </p>
        <InviteManager
          invites={invites.map((i) => ({ email: i.email, note: i.note }))}
        />
      </section>
    </div>
  );
}
