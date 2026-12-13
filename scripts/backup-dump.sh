#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# backup-dump.sh — one consistent snapshot of FitLog's data, ready to encrypt
# ═══════════════════════════════════════════════════════════════════════════
#
#   scripts/backup-dump.sh <database-url> <output-dir>
#
# Writes into <output-dir>:
#   public.dump          every FitLog table: schema + rows (pg_dump custom format)
#   auth_users.csv       login accounts      (from private.backup_auth_users)
#   auth_identities.csv  Google links etc.   (from private.backup_auth_identities)
#
# ONE SNAPSHOT: a single psql session opens a REPEATABLE READ transaction,
# exports its snapshot, runs pg_dump against THAT snapshot (via \!), then
# exports the two login tables inside the same transaction. Everything is
# read as of one moment, so an account created or deleted mid-backup cannot
# leave app rows and login rows that disagree (Codex review, launch round 1).
#
# Used by .github/workflows/backup.yml on Linux. Needs psql/pg_dump 16+ (for
# SHELL_EXIT_CODE) and at least as new as the server. The URL's role must be
# fitlog_backup (db/roles/006).

set -euo pipefail

export BACKUP_DB_URL="$1"
OUT="$(cd "$2" && pwd)"
export BACKUP_OUT="$OUT"
export PG_DUMP="${PG_BIN:+$PG_BIN/}pg_dump"
psql_bin="${PG_BIN:+$PG_BIN/}psql"
restore_bin="${PG_BIN:+$PG_BIN/}pg_restore"

# \copy writes relative to psql's working directory.
cd "$OUT"

"$psql_bin" "$BACKUP_DB_URL" -X -q -v ON_ERROR_STOP=1 <<'SQL'
BEGIN ISOLATION LEVEL REPEATABLE READ, READ ONLY;
SELECT pg_export_snapshot() AS snapshot \gset
\setenv BACKUP_SNAPSHOT :snapshot
\! "$PG_DUMP" "$BACKUP_DB_URL" --snapshot="$BACKUP_SNAPSHOT" --format=custom --compress=9 --schema=public --no-owner --no-privileges --file="$BACKUP_OUT/public.dump"
-- \! cannot stop psql by itself: turn a failed pg_dump into an SQL error.
SELECT CASE WHEN :SHELL_EXIT_CODE = 0 THEN 'pg_dump ok' ELSE (1 / 0)::text END AS dump_check \gset
\copy (SELECT * FROM private.backup_auth_users) TO 'auth_users.csv' WITH (FORMAT csv, HEADER)
\copy (SELECT * FROM private.backup_auth_identities) TO 'auth_identities.csv' WITH (FORMAT csv, HEADER)
COMMIT;
SQL

# Prove the dump is readable and complete before anyone relies on it.
tables=$("$restore_bin" --list public.dump | grep -c " TABLE DATA public " || true)
users=$(($(wc -l < auth_users.csv) - 1))
echo "One snapshot: $tables tables with data, $users login accounts."
if [ "$tables" -lt 20 ]; then
  echo "Only $tables tables dumped — expected the full schema. Not keeping this backup." >&2
  exit 1
fi
