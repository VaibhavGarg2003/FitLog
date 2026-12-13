-- Report moderation
-- ═════════════════
--
-- Reports used to be deleted 90 days after they were made, even if nobody had
-- looked at them. Now the owner reviews them on /admin: OPEN reports are kept
-- until reviewed, and REVIEWED ones are kept 180 days after review (the
-- period India's IT Rules 2021, rule 3(1)(g), ask platforms to preserve such
-- records), then the nightly job removes them.
--
-- Existing reports stay OPEN (the column default), so none can expire unseen.
--
-- DDL is `prisma migrate diff` output, verbatim; the review-consistency CHECK
-- is appended. SAFE TO APPLY BEFORE THE CODE DEPLOYS: additive only.

-- AlterTable
ALTER TABLE "user_reports" ADD COLUMN     "resolution" VARCHAR(500),
ADD COLUMN     "reviewed_at" TIMESTAMP(3),
ADD COLUMN     "reviewed_by" TEXT;

-- CreateIndex
CREATE INDEX "user_reports_status_created_at_idx" ON "user_reports"("status", "created_at");

-- CreateIndex
CREATE INDEX "user_reports_reviewed_at_idx" ON "user_reports"("reviewed_at");

-- Nothing marks reports REVIEWED before this migration, but if a row was
-- changed by hand, date it so the constraint below can hold.
UPDATE "user_reports" SET "reviewed_at" = "created_at"
WHERE "status" = 'REVIEWED' AND "reviewed_at" IS NULL;

-- ── Value constraints ───────────────────────────────────────────────
-- A REVIEWED report always says when; an OPEN one never does. Retention
-- relies on this: it deletes by reviewed_at.
ALTER TABLE "user_reports"
  ADD CONSTRAINT "user_reports_review_consistency_check"
  CHECK (("status" = 'OPEN') = ("reviewed_at" IS NULL));
