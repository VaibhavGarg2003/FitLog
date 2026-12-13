-- Password reset grants
-- ═════════════════════
--
-- One row per password-reset email link that Supabase has verified. The
-- reset form spends it (single UPDATE … WHERE used_at IS NULL AND
-- expires_at > now()) to set a new password without the old one. Only the
-- SHA-256 of the grant token is stored.
--
-- DDL is `prisma migrate diff` output, verbatim; CHECK + RLS appended.
-- SAFE TO APPLY BEFORE THE CODE DEPLOYS: additive only.

-- CreateTable
CREATE TABLE "password_reset_grants" (
    "token_hash" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_grants_pkey" PRIMARY KEY ("token_hash")
);

-- CreateIndex
CREATE INDEX "password_reset_grants_user_id_idx" ON "password_reset_grants"("user_id");

-- CreateIndex
CREATE INDEX "password_reset_grants_expires_at_idx" ON "password_reset_grants"("expires_at");

-- ── Value constraints ───────────────────────────────────────────────
ALTER TABLE "password_reset_grants"
  ADD CONSTRAINT "password_reset_grants_token_hash_check"
  CHECK ("token_hash" ~ '^[0-9a-f]{64}$');

-- ── Row Level Security ──────────────────────────────────────────────
ALTER TABLE "password_reset_grants" ENABLE ROW LEVEL SECURITY;
