# Backups and restore

FitLog's database is on Supabase's free plan, which has **no restorable
backups**. This repository makes its own: every night
`.github/workflows/backup.yml` dumps the production database, encrypts the
dump to the owner's public key, and keeps it for **14 days** as a workflow
artifact. The repository is public, so the artifacts are encrypted with
[`age`](https://age-encryption.org); only the owner's private key, which is
never stored in GitHub, can open them.

## What a backup contains

| File inside the archive | What it holds |
|---|---|
| `public.dump` | Every FitLog table: schema and rows (Postgres custom format) |
| `auth.dump` | Rows of `auth.users` and `auth.identities`: accounts and Google links |

It does **not** contain database roles (re-create them with `db/roles/*.sql`)
or Supabase project settings (auth providers, SMTP, redirect URLs).

## One-time setup

1. **Make a key pair** on your own computer (Windows: `winget install FiloSottile.age`):
   ```
   age-keygen -o fitlog-backup-key.txt
   ```
   The file holds the private key. The `Public key: age1…` line it prints is
   the public key. Keep the file **offline** (password manager or USB stick).
   Losing it means the backups can never be opened.
2. **Create the read-only backup login** with `db/roles/006_backup_role.sql`
   (Supabase SQL editor, production project, as `postgres`). In the SQL
   editor, replace `:'backup_password'` with a long random password in single
   quotes.
3. **Add two GitHub secrets** (repo → Settings → Secrets and variables → Actions):
   - `BACKUP_DATABASE_URL` =
     `postgresql://fitlog_backup.<project-ref>:<password>@<pooler-host>:5432/postgres`
     (the **session** pooler, port 5432)
   - `BACKUP_AGE_RECIPIENT` = the `age1…` public key
4. **Run it once:** Actions → Database Backup → Run workflow. It should end
   green with an artifact named `fitlog-backup-<date>.tar.age`.

## Restore rehearsal (do this once, then every few months)

A backup you have never restored is a hope, not a backup. Rehearse into a
throwaway local database, never into production:

```
# 1. Download the newest artifact from the Database Backup run, unzip it, then:
age --decrypt -i fitlog-backup-key.txt -o backup.tar fitlog-backup-<date>.tar.age
tar -xf backup.tar          # → public.dump, auth.dump

# 2. Restore into a local Postgres 17 database:
createdb fitlog_restore_test
pg_restore --no-owner --clean --if-exists --dbname=fitlog_restore_test public.dump

# 3. Check it looks right:
psql fitlog_restore_test -c "select count(*) from users;"
psql fitlog_restore_test -c "select count(*) from workout_sessions;"

# 4. Delete the decrypted files and the test database when done:
dropdb fitlog_restore_test
```

## Real restore (if production data is lost)

1. Stop writes: pause the Vercel deployment (or set `CHAT_WRITES_PAUSED=true`).
2. Decrypt the newest good backup as above.
3. Restore into the production project (or a new Supabase project) with the
   `postgres` break-glass credential:
   ```
   pg_restore --no-owner --clean --if-exists --dbname="$POSTGRES_URL" public.dump
   pg_restore --no-owner --data-only --disable-triggers --dbname="$POSTGRES_URL" auth.dump
   ```
   For a NEW project, restore `auth.dump` before users sign in, and set up
   auth providers, SMTP and redirect URLs again.
4. Re-run the role scripts in `db/roles/` (README there) so `fitlog_app`,
   `fitlog_migrate`, `fitlog_django` and `fitlog_backup` get their grants back.
5. Check the app, then resume writes.
