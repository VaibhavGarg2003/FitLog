/**
 * Authenticated App Layout
 * ════════════════════════
 *
 * Wraps all pages that need: auth + bottom nav + profile guard.
 * Route group (app) → URL has no "/app/" prefix.
 *
 * PROFILE GUARD:
 * ──────────────
 * Checks is_onboarded = true before rendering any page.
 * Non-onboarded users are redirected to /onboarding.
 *
 * NOTE: /onboarding lives at app/onboarding (outside this group)
 * so it never triggers this layout — no infinite loop possible.
 *
 * WHY getAppShellProfile() AND NOT getProfileByUserId()?
 * ───────────────────────────────────────────────────────
 * A profile row can exist with is_onboarded = false (partial write / crash).
 * is_onboarded = true is the correct signal that setup is complete. The same
 * two-column query also returns the stored timezone for <TimezoneSync />, so
 * the guard and the sync share one lightweight read.
 *
 * WHY HERE AND NOT IN proxy.ts?
 * ─────────────────────────────
 * proxy.ts = Edge Runtime = no Prisma. This layout = Server Component = DB ok.
 */
import { redirect } from "next/navigation";
import { getAuthUserId } from "@/lib/supabase/server";
import { getAppShellProfile } from "@/lib/repositories/profile.repository";
import { TopNav } from "@/components/shared/top-nav";
import { BottomNav } from "@/components/shared/bottom-nav";
import { TimezoneSync } from "@/components/shared/timezone-sync";
import { TimezoneProvider } from "@/components/shared/timezone-provider";
import { TimezonePrompt } from "@/components/shared/timezone-prompt";
import { todayForUser } from "@/lib/utils/local-date";
import { OutboxProvider } from "@/lib/offline/outbox-provider";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { LiveChatProvider } from "@/components/chat/live-provider";
import { LegalUpdateBanner } from "@/components/legal/legal-update-banner";
import { LEGAL_VERSION } from "@/lib/legal/config";
import { AccountWatcher } from "@/components/shared/account-watcher";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Local JWT verification (no network round-trip). The proxy already
  // validated auth first; this is the belt-and-suspenders check.
  const userId = await getAuthUserId();
  if (!userId) {
    redirect("/login");
  }

  // Redirect to onboarding if setup is not complete
  const shell = await getAppShellProfile(userId);
  if (!shell.isOnboarded) {
    redirect("/onboarding");
  }

  return (
    // Full-viewport app shell — background + chrome always 100% wide.
    // No pixel max-width on the shell; only horizontal padding as gutters.
    // Page components use grids inside this full-width main.
    // OutboxProvider: queued offline sets for THIS user, synced in the
    // background on every app page (see lib/offline/outbox-provider.tsx).
    // TimezoneProvider: the saved time zone is the ONE calendar the app runs
    // on — "today" everywhere comes from it (components/shared/timezone-provider).
    // key={userId}: a different account remounts the whole shell, so no state,
    // socket, timer or pending callback from the previous account survives.
    <OutboxProvider key={userId} userId={userId}>
      <TimezoneProvider
        savedTimeZone={shell.timezone}
        initialToday={todayForUser(shell.timezone)}
      >
      {/* LiveChatProvider: the live-chat socket (buddies who opted in only);
          chat falls back to polling without it. */}
      <LiveChatProvider>
      {/* data-fitlog-account: which account this page belongs to; every
          API call from it says so (lib/api/api-fetch.ts). */}
      <div
        data-fitlog-account={userId}
        className="w-full min-h-dvh bg-background flex flex-col"
      >
        <AccountWatcher />
        {/* Desktop nav + mobile logo/home bar (responsive; see top-nav.tsx) */}
        <TopNav />
        {/* Offline / sync status — renders nothing when all is well */}
        <OfflineBanner />
        {/* Terms / Privacy Policy notice — only while the version this user
            agreed to is not the current one (see legal-update-banner.tsx) */}
        {shell.legalVersion !== LEGAL_VERSION && (
          <LegalUpdateBanner
            currentVersion={LEGAL_VERSION}
            agreedVersion={shell.legalVersion}
          />
        )}
        {/* Bottom padding only below lg where the fixed BottomNav sits. */}
        <main className="w-full flex-1 px-4 sm:px-6 lg:px-8 xl:px-10 pt-4 pb-24 lg:pb-8">
          {children}
        </main>
        <BottomNav />
        <TimezoneSync savedTimeZone={shell.timezone} />
        <TimezonePrompt userId={userId} />
      </div>
      </LiveChatProvider>
      </TimezoneProvider>
    </OutboxProvider>
  );
}

