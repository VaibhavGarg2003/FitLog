-- Meal log requests (retry safety)
-- ════════════════════════════════
--
-- One row per "log this food / meal" action, keyed by the browser's id for
-- that action. completed_at is set in the same transaction as the meal, so a
-- retried request finds a completed row and writes nothing twice. An AI meal
-- claims its row before calling the AI (completed_at NULL = in progress).
-- Kept 2 days (nightly job).
--
-- DDL is `prisma migrate diff` output, verbatim; RLS appended.
-- SAFE TO APPLY BEFORE THE CODE DEPLOYS: additive only.

-- CreateTable
CREATE TABLE "meal_log_requests" (
    "user_id" TEXT NOT NULL,
    "request_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "claim_token" UUID,

    CONSTRAINT "meal_log_requests_pkey" PRIMARY KEY ("user_id","request_id")
);

-- CreateIndex
CREATE INDEX "meal_log_requests_created_at_idx" ON "meal_log_requests"("created_at");

-- AddForeignKey
ALTER TABLE "meal_log_requests" ADD CONSTRAINT "meal_log_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── Row Level Security ──────────────────────────────────────────────
ALTER TABLE "meal_log_requests" ENABLE ROW LEVEL SECURITY;
