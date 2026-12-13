-- ═══════════════════════════════════════════════════════════════════════════
-- 007 — Account deletion keeps the legally required registration record
-- ═══════════════════════════════════════════════════════════════════════════
--
-- WHAT THIS SOLVES
-- ────────────────
-- India's IT Rules 2021, rule 3(1)(h), ask platforms to keep the details
-- collected at registration for 180 days after an account is cancelled.
-- FitLog keeps exactly those (email, name, sign-up date) in
-- public.account_deletion_records (Prisma migration 20261213050000) and the
-- nightly job deletes each record after 180 days.
--
-- The record MUST be written in the SAME transaction as the deletion. Writing
-- it from the app around the deletion call could lose it (Codex review,
-- launch round 3): a deletion whose response was lost, or two deletions
-- racing, could each end with the account gone and its record withdrawn.
-- Inside the function they commit or roll back together.
--
-- This redefines private.delete_user_account from 002 (same signature, same
-- owner, same grants: still EXECUTE for fitlog_deleter only).
--
-- HOW TO RUN — as `postgres` (SQL editor is fine; no variables needed),
-- AFTER the Prisma migrations have created account_deletion_records:
--
--   psql "$SUPERUSER_DIRECT_URL" -f db/roles/007_deletion_keeps_registration_record.sql
--
-- Re-runnable. Undo: re-run the function block of 002 (deletion without the
-- record), which is NOT recommended once the app relies on this.
-- ═══════════════════════════════════════════════════════════════════════════

\set ON_ERROR_STOP on

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.account_deletion_records') IS NULL THEN
    RAISE EXCEPTION
      'public.account_deletion_records not found. Apply the Prisma migrations first.';
  END IF;
  IF to_regprocedure('private.delete_user_account(uuid)') IS NULL THEN
    RAISE EXCEPTION 'private.delete_user_account not found. Apply db/roles/002 first.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION private.delete_user_account(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  deleted_app boolean := false;
BEGIN
  -- 1. The registration record, from the login (auth.users) and, when the
  --    person finished onboarding, their FitLog profile name and sign-up
  --    date. A repeated or concurrent deletion updates the same record
  --    (unique user_id) instead of failing or losing it.
  INSERT INTO public.account_deletion_records
    (id, user_id, email, name, account_created_at, deleted_at)
  SELECT gen_random_uuid()::text,
         p_user_id::text,
         coalesce(au.email, pu.email),
         coalesce(pu.name, au.raw_user_meta_data ->> 'full_name', au.raw_user_meta_data ->> 'name'),
         coalesce(pu.created_at, au.created_at AT TIME ZONE 'UTC'),
         now() AT TIME ZONE 'UTC'
    FROM (SELECT p_user_id AS id) target
    LEFT JOIN auth.users au ON au.id = target.id
    LEFT JOIN public.users pu ON pu.id = target.id::text
   WHERE coalesce(au.email, pu.email) IS NOT NULL
  ON CONFLICT (user_id) DO UPDATE SET deleted_at = EXCLUDED.deleted_at;

  -- 2. The deletion itself (cascades to every app table and share link).
  DELETE FROM public.users WHERE id = p_user_id::text;
  deleted_app := FOUND;

  -- Auth user may already be gone (partial prior attempt); ignore miss.
  DELETE FROM auth.users WHERE id = p_user_id;

  RETURN deleted_app;
END;
$$;

ALTER FUNCTION private.delete_user_account(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.delete_user_account(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.delete_user_account(uuid) TO fitlog_deleter;

-- ── Verify ──────────────────────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT has_table_privilege('postgres', 'public.account_deletion_records', 'INSERT') THEN
    RAISE EXCEPTION '007 verification failed: the function owner cannot write the record';
  END IF;
  IF has_function_privilege('fitlog_app', 'private.delete_user_account(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION '007 verification failed: fitlog_app must never execute account deletion';
  END IF;
  RAISE NOTICE '007 verified: deletion records registration details in the same transaction.';
END $$;

COMMIT;
