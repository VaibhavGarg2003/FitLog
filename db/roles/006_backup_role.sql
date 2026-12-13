-- ═══════════════════════════════════════════════════════════════════════════
-- 006 — fitlog_backup: read-only role for the nightly encrypted backup
-- ═══════════════════════════════════════════════════════════════════════════
--
-- WHAT THIS SOLVES
-- ────────────────
-- Supabase's free plan gives no restorable backups. The nightly GitHub
-- Actions job (.github/workflows/backup.yml → scripts/backup-dump.sh) dumps
-- the database, encrypts it and keeps 14 days of copies. It needs a login that
-- can READ everything it dumps and change nothing — never the break-glass
-- `postgres` credential.
--
-- fitlog_backup gets:
--   schema public     SELECT on every table and sequence (now and future)
--   private.backup_auth_users / private.backup_auth_identities
--                     read-only VIEWS of auth.users / auth.identities, so a
--                     restore brings people's logins back, not just their data
--
-- WHY VIEWS FOR THE AUTH TABLES: on hosted Supabase, `postgres` cannot grant
-- USAGE on the `auth` schema to another role (the GRANT only warns — see the
-- note in 001 and Supabase's KB). A view owned by `postgres` reads auth.users
-- with postgres' rights, and fitlog_backup only needs SELECT on the view and
-- USAGE on `private`, both of which postgres CAN grant.
--
-- BYPASSRLS like the other app roles: every public table has deny-all RLS
-- (zero policies), and pg_dump refuses to dump a table whose rows RLS would
-- hide. It can still only READ what the grants below allow.
--
-- HOW TO RUN — as `postgres` (SQL editor: replace :'backup_password' with a
-- quoted password; see docs/BACKUP_AND_RESTORE.md):
--
--   psql "$SUPERUSER_DIRECT_URL" \
--     -v backup_password="$(openssl rand -hex 32)" \
--     -f db/roles/006_backup_role.sql
--
-- Then store the SESSION-pooler URL as the GitHub secret BACKUP_DATABASE_URL:
--   postgresql://fitlog_backup.<project-ref>:<password>@<pooler-host>:5432/postgres
--
-- Re-runnable: the role is created once; views and grants are idempotent.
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

-- Answers only true/false: a SELECT of set_config() itself would print the
-- password back in the SQL editor's results (it did, in the first prod run).
SELECT set_config('fitlog.backup_password', :'backup_password', true) IS NOT NULL
  AS password_received;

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

-- Read-only windows onto the login tables (see WHY VIEWS above). Plain views
-- (not security_invoker), owned by postgres, so they read with its rights.
--
-- Only the WRITABLE columns: Supabase's auth tables have generated columns
-- (e.g. auth.identities.email), which Postgres computes itself and which a
-- restore cannot COPY back in (Codex review, launch round 2). The column list
-- is read from the live table, so RE-RUN THIS SCRIPT after a Supabase auth
-- upgrade adds columns — the views (and so the backups) do not grow by
-- themselves.
CREATE SCHEMA IF NOT EXISTS private;
DO $$
DECLARE
  source text;
  columns text;
BEGIN
  FOREACH source IN ARRAY ARRAY['users', 'identities'] LOOP
    SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum)
      INTO columns
      FROM pg_attribute a
      JOIN pg_class c ON c.oid = a.attrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'auth' AND c.relname = source
       AND a.attnum > 0 AND NOT a.attisdropped AND a.attgenerated = '';
    IF columns IS NULL THEN
      RAISE EXCEPTION '006: auth.% not found', source;
    END IF;
    -- DROP first: CREATE OR REPLACE cannot remove columns from a view.
    EXECUTE format('DROP VIEW IF EXISTS private.%I', 'backup_auth_' || source);
    EXECUTE format('CREATE VIEW private.%I AS SELECT %s FROM auth.%I',
                   'backup_auth_' || source, columns, source);
  END LOOP;
END $$;
REVOKE ALL ON private.backup_auth_users, private.backup_auth_identities FROM PUBLIC;
-- Supabase's API roles must never see these, whatever default privileges say.
DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role', 'fitlog_app', 'fitlog_migrate', 'fitlog_django'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format(
        'REVOKE ALL ON private.backup_auth_users, private.backup_auth_identities FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
GRANT USAGE ON SCHEMA private TO fitlog_backup;
GRANT SELECT ON private.backup_auth_users, private.backup_auth_identities TO fitlog_backup;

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

  -- Schema USAGE is checked explicitly: a table grant is useless without it
  -- (an earlier draft passed this check while the auth dump would fail).
  IF NOT has_schema_privilege('fitlog_backup', 'public', 'USAGE')
     OR NOT has_schema_privilege('fitlog_backup', 'private', 'USAGE') THEN
    RAISE EXCEPTION '006 verification failed: missing schema USAGE';
  END IF;

  IF NOT has_table_privilege('fitlog_backup', 'private.backup_auth_users', 'SELECT')
     OR NOT has_table_privilege('fitlog_backup', 'private.backup_auth_identities', 'SELECT') THEN
    RAISE EXCEPTION '006 verification failed: auth views not readable';
  END IF;

  -- The views must read with the OWNER's rights, and the owner must be able to
  -- read auth.users — otherwise the nightly export would fail at 2 am.
  IF NOT has_table_privilege(
       (SELECT viewowner FROM pg_views WHERE schemaname = 'private' AND viewname = 'backup_auth_users'),
       'auth.users', 'SELECT') THEN
    RAISE EXCEPTION '006 verification failed: view owner cannot read auth.users';
  END IF;

  -- No generated column may reach the backup: a restore could not load it.
  IF EXISTS (
    SELECT 1
      FROM pg_attribute v
      JOIN pg_class vc ON vc.oid = v.attrelid
      JOIN pg_namespace vn ON vn.oid = vc.relnamespace AND vn.nspname = 'private'
      JOIN pg_namespace an ON an.nspname = 'auth'
      JOIN pg_class ac ON ac.relnamespace = an.oid
                      AND ac.relname = substr(vc.relname, length('backup_auth_') + 1)
      JOIN pg_attribute t ON t.attrelid = ac.oid AND t.attname = v.attname
     WHERE vc.relname IN ('backup_auth_users', 'backup_auth_identities')
       AND v.attnum > 0 AND t.attgenerated <> ''
  ) THEN
    RAISE EXCEPTION '006 verification failed: a generated auth column is in a backup view';
  END IF;

  -- The app and API roles must not be able to read the login views.
  -- (Platform roles that read everything by design, such as Postgres's
  -- pg_read_all_data and Supabase's internal admin roles, are not checked.)
  IF EXISTS (
    SELECT 1 FROM pg_roles r
    WHERE r.rolname IN ('anon', 'authenticated', 'service_role',
                        'fitlog_app', 'fitlog_migrate', 'fitlog_django', 'fitlog_deleter')
      AND (has_table_privilege(r.oid, 'private.backup_auth_users', 'SELECT')
           OR has_table_privilege(r.oid, 'private.backup_auth_identities', 'SELECT'))
  ) THEN
    RAISE EXCEPTION '006 verification failed: another role can read the auth views';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname IN ('public', 'private', 'auth') AND c.relkind IN ('r', 'p', 'v')
      AND has_table_privilege('fitlog_backup', c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE')
  ) THEN
    RAISE EXCEPTION '006 verification failed: fitlog_backup can write somewhere';
  END IF;

  RAISE NOTICE '006 verified: fitlog_backup reads public + the two auth views and writes nothing.';
END $$;

COMMIT;
