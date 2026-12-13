-- Undo 006: remove the backup role and everything granted to it.
-- Run as postgres. Afterwards, delete the BACKUP_DATABASE_URL GitHub secret
-- (the nightly backup job will start failing, which is the point).

\set ON_ERROR_STOP on

BEGIN;

ALTER DEFAULT PRIVILEGES FOR ROLE fitlog_migrate IN SCHEMA public
  REVOKE SELECT ON TABLES FROM fitlog_backup;
ALTER DEFAULT PRIVILEGES FOR ROLE fitlog_migrate IN SCHEMA public
  REVOKE SELECT ON SEQUENCES FROM fitlog_backup;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM fitlog_backup;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM fitlog_backup;
REVOKE ALL ON SCHEMA public FROM fitlog_backup;
DROP VIEW IF EXISTS private.backup_auth_users, private.backup_auth_identities;
REVOKE ALL ON SCHEMA private FROM fitlog_backup;

DROP ROLE IF EXISTS fitlog_backup;

COMMIT;
