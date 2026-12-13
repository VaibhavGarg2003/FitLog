-- ═══════════════════════════════════════════════════════════════════════════
-- 006 — fitlog_backup: read-only role for the nightly encrypted backup
-- ═══════════════════════════════════════════════════════════════════════════
--
-- WHAT THIS SOLVES
-- ────────────────
-- Supabase's free plan gives no restorable backups. The nightly GitHub
-- Actions job (.github/workflows/backup.yml) dumps the database, encrypts it
-- and keeps 14 days of copies. It needs a login that can READ everything it
-- dumps and change nothing — never the break-glass `postgres` credential.
--
-- fitlog_backup gets:
--   schema public          SELECT on every table and sequence (now and future)
--   auth.users,            SELECT — accounts and Google links, so a restore
--   auth.identities        brings people's logins back, not just their data
--
-- BYPASSRLS like the other app roles: every public table has deny-all RLS
-- (zero policies), and pg_dump refuses to dump a table whose rows RLS would
-- hide. It can still only READ what the grants below allow.
--
-- HOW TO RUN — as `postgres` (SQL editor: replace :'backup_password' with a
-- quoted password; see DEPLOY steps in docs/BACKUP_AND_RESTORE.md):
--
--   psql "$SUPERUSER_DIRECT_URL" \
--     -v backup_password="$(openssl rand -hex 32)" \
--     -f db/roles/006_backup_role.sql
--
-- Then store the SESSION-pooler URL as the GitHub secret BACKUP_DATABASE_URL:
--   postgresql://fitlog_backup.<project-ref>:<password>@<pooler-host>:5432/postgres
--
-- Re-runnable: the role is created once; grants are idempotent.
-- Undo: db/roles/006_backup_role_rollback.sql
-- ═══════════════════════════════════════════════════════════════════════════

\set ON_ERROR_STOP on

BEGIN;

DO $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION '006 must run as postgres; current_user = %', current_user;
  END IF;
END $$;

SELECT set_config('fitlog.backup_password', :'backup_password', true);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fitlog_backup') THEN
    EXECUTE format(
      'CREATE ROLE fitlog_backup LOGIN PASSWORD %L
         NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT BYPASSRLS',
      current_setting('fitlog.backup_password')
    );
  END IF;
END $$;

-- A backup login has no business holding a connection for long.
ALTER ROLE fitlog_backup SET statement_timeout = '15min';
ALTER ROLE fitlog_backup SET default_transaction_read_only = on;

GRANT USAGE ON SCHEMA public TO fitlog_backup;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO fitlog_backup;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO fitlog_backup;

-- Tables created later by migrations (run as fitlog_migrate) are covered too.
ALTER DEFAULT PRIVILEGES FOR ROLE fitlog_migrate IN SCHEMA public
  GRANT SELECT ON TABLES TO fitlog_backup;
ALTER DEFAULT PRIVILEGES FOR ROLE fitlog_migrate IN SCHEMA public
  GRANT SELECT ON SEQUENCES TO fitlog_backup;

GRANT USAGE ON SCHEMA auth TO fitlog_backup;
GRANT SELECT ON auth.users, auth.identities TO fitlog_backup;

-- ── Verify: reads what it must, writes nothing ──────────────────────────────
DO $$
DECLARE missing int;
BEGIN
  SELECT count(*) INTO missing
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    AND NOT has_table_privilege('fitlog_backup', c.oid, 'SELECT');
  IF missing > 0 THEN
    RAISE EXCEPTION '006 verification failed: % public tables not readable', missing;
  END IF;

  IF NOT has_table_privilege('fitlog_backup', 'auth.users', 'SELECT')
     OR NOT has_table_privilege('fitlog_backup', 'auth.identities', 'SELECT') THEN
    RAISE EXCEPTION '006 verification failed: auth tables not readable';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname IN ('public', 'auth') AND c.relkind IN ('r', 'p')
      AND has_table_privilege('fitlog_backup', c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE')
  ) THEN
    RAISE EXCEPTION '006 verification failed: fitlog_backup can write somewhere';
  END IF;

  RAISE NOTICE '006 verified: fitlog_backup can read public + auth.users/identities and write nothing.';
END $$;

COMMIT;
