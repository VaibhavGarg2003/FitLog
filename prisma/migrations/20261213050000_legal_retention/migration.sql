-- Legal retention: report holds + registration records after deletion
-- ════════════════════════════════════════════════════════════════════
--
-- user_reports.legal_hold — the owner can freeze a report (a complaint, a
-- police request); the nightly job never deletes a held report.
--
-- account_deletion_records — when an account is deleted, its registration
-- details (email, name, sign-up date) are kept for 180 days, as India's
-- IT Rules 2021 rule 3(1)(h) asks of platforms, then the nightly job removes
-- them. Everything the person logged is still deleted at once.
--
-- DDL is `prisma migrate diff` output, verbatim; RLS appended.
-- SAFE TO APPLY BEFORE THE CODE DEPLOYS: additive only.

-- AlterTable
ALTER TABLE "user_reports" ADD COLUMN     "legal_hold" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "account_deletion_records" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "account_created_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_deletion_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "account_deletion_records_user_id_key" ON "account_deletion_records"("user_id");

-- CreateIndex
CREATE INDEX "account_deletion_records_deleted_at_idx" ON "account_deletion_records"("deleted_at");

-- ── Row Level Security ──────────────────────────────────────────────
ALTER TABLE "account_deletion_records" ENABLE ROW LEVEL SECURITY;
