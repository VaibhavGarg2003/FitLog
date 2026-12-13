-- Profile legal consent — which Terms + Privacy Policy version, and when
-- ═══════════════════════════════════════════════════════════════════════
--
-- WHY: the app now publishes Terms and a Privacy Policy and asks for consent
-- to process health-related data at onboarding. Consent that is not recorded
-- cannot be shown later, so the version agreed to and the time are stored.
--
-- SAFE TO APPLY BEFORE THE CODE DEPLOYS: two nullable columns, no default, no
-- backfill. In Postgres that is a catalog-only change (no table rewrite), and
-- the old code never selects them.
--
-- Existing rows stay NULL on purpose: nobody is recorded as having agreed to
-- documents they have not seen. The app shell shows those users a notice
-- banner until they agree (components/legal/legal-update-banner.tsx).
--
-- Hand-written, not `prisma migrate diff` output: the diff against the live
-- database also proposes dropping the Django-owned tables (auth_*, django_*,
-- share_links), which Prisma does not model and must never touch.
--
-- IF NOT EXISTS makes it safe to run twice: on a database where the columns
-- were added by hand first (the dev project, during development) Prisma
-- still records the migration as applied instead of failing on a duplicate.

ALTER TABLE "profiles"
  ADD COLUMN IF NOT EXISTS "legal_version" TEXT,
  ADD COLUMN IF NOT EXISTS "legal_accepted_at" TIMESTAMP(3);
