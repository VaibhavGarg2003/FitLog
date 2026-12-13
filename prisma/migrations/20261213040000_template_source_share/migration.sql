-- Copying a shared plan is idempotent
-- ═══════════════════════════════════
--
-- The Django share service records which shared link a template was copied
-- from. Unique per user, so a double tap or retried "Copy this plan" keeps
-- one copy instead of two. NULL (the user's own templates) is unrestricted.
--
-- No grant change: fitlog_django's table-level INSERT/SELECT on
-- workout_templates (db/roles/005) already covers a new column.
--
-- DDL is `prisma migrate diff` output, verbatim.
-- SAFE TO APPLY BEFORE THE CODE DEPLOYS: additive only (nullable column).

-- AlterTable
ALTER TABLE "workout_templates" ADD COLUMN     "source_share_slug" VARCHAR(32);

-- CreateIndex
CREATE UNIQUE INDEX "workout_templates_user_id_source_share_slug_key" ON "workout_templates"("user_id", "source_share_slug");
