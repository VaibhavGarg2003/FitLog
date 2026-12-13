-- Beta invites (invite-only signup)
-- ═════════════════════════════════
--
-- While SIGNUP_MODE=invite, only addresses in this table can create a FitLog
-- account. Emails are stored trimmed and lower-case (enforced below), so a
-- lookup is a plain primary-key match.
--
-- DDL is `prisma migrate diff` output, verbatim; CHECK + RLS appended.
-- SAFE TO APPLY BEFORE THE CODE DEPLOYS: additive only.

-- CreateTable
CREATE TABLE "beta_invites" (
    "email" TEXT NOT NULL,
    "note" VARCHAR(200),
    "invited_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "beta_invites_pkey" PRIMARY KEY ("email")
);

-- ── Value constraints ───────────────────────────────────────────────
ALTER TABLE "beta_invites"
  ADD CONSTRAINT "beta_invites_email_normalised_check"
  CHECK ("email" = lower(btrim("email")) AND length("email") BETWEEN 3 AND 254 AND position('@' in "email") > 1);

-- ── Row Level Security ──────────────────────────────────────────────
ALTER TABLE "beta_invites" ENABLE ROW LEVEL SECURITY;
