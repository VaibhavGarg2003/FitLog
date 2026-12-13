# Backups and restore

FitLog's database is on Supabase's free plan, which has **no restorable
backups**. This repository makes its own: every night
`.github/workflows/backup.yml` runs `scripts/backup-dump.sh`, encrypts the
result to the owner's public key, and keeps it for **14 days** as a workflow
artifact. The repository is public, so the artifacts are encrypted with
[`age`](https://age-encryption.org); only the owner's private key, which is
never stored in GitHub, can open them.

## What a backup contains

All three files are read from **one database snapshot**, so app data and
logins always match.

| File inside the archive | What it holds |
|---|---|
| `public.dump` | Every FitLog table: schema and rows (Postgres custom format) |
| `auth_users.csv` | Login accounts (`auth.users`, including password hashes) |
| `auth_identities.csv` | Sign-in methods such as Google links (`auth.identities`) |

It does **not** contain database roles (re-create them with `db/roles/*.sql`)
or Supabase project settings (auth providers, SMTP, email templates,
redirect URLs).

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
   quotes. It must end with `006 verified`. **Run it again after a Supabase
   upgrade adds columns to the login tables**: the backup views list the
   columns that existed when the script ran (and leave out generated columns,
   which a restore cannot load).
3. **Add two GitHub secrets** (repo → Settings → Secrets and variables → Actions):
   - `BACKUP_DATABASE_URL` =
     `postgresql://fitlog_backup.<project-ref>:<password>@<pooler-host>:5432/postgres`
     (the **session** pooler, port 5432)
   - `BACKUP_AGE_RECIPIENT` = the `age1…` public key
4. **Run it once:** Actions → Database Backup → Run workflow. It should end
   green with an artifact named `fitlog-backup-<date>.tar.age`, and the log
   line `One snapshot: N tables with data, M login accounts.`

## Restore rehearsal (do this once, then every few months)

A backup you have never restored is a hope, not a backup. Rehearse into a
throwaway local database, never into production:

```
# 1. Download the newest artifact from the Database Backup run, unzip it, then:
age --decrypt -i fitlog-backup-key.txt -o backup.tar fitlog-backup-<date>.tar.age
tar -xf backup.tar          # → public.dump, auth_users.csv, auth_identities.csv

# 2. Restore the app data into a local Postgres 17 database:
createdb fitlog_restore_test
pg_restore --no-owner --clean --if-exists --dbname=fitlog_restore_test public.dump

# 3. Check it looks right:
psql fitlog_restore_test -c "select count(*) from users;"
psql fitlog_restore_test -c "select count(*) from workout_sessions;"
wc -l auth_users.csv        # accounts + 1 header line

# 4. Delete the decrypted files and the test database when done:
dropdb fitlog_restore_test
```

## Real restore (if production data is lost)

1. **Stop every writer first.** Restoring while people (or jobs) keep writing
   loses data.
   - Vercel → Settings → Environment Variables: `MAINTENANCE_MODE=true`, redeploy.
     Every API call and every signed-in page now answers 503 with a
     maintenance page; only the home, privacy and terms pages stay up.
   - Render → Environment: `MAINTENANCE_MODE=true`, redeploy. Every request
     except the health checks answers 503, and live chat refuses connections.
   - GitHub → Actions: disable the "Chat Retention" and "Database Backup"
     workflows until the restore is done.
   - Maintenance mode answers 503 to EVERY API call and signed-in page (reads
     too, since some reads write), and Render refuses live-chat connections.
     Wait 2 minutes after both redeploys so requests already in flight finish.
2. Decrypt the newest good backup as above.
3. Restore into the production project (or a new Supabase project) with the
   `postgres` break-glass credential. The login CSVs hold only writable
   columns; Postgres recomputes generated ones (such as `identities.email`):
   ```
   pg_restore --no-owner --clean --if-exists --dbname="$POSTGRES_URL" public.dump
   # Logins: the CSV header names the columns, so pass them explicitly.
   psql "$POSTGRES_URL" -c "\copy auth.users ($(head -1 auth_users.csv)) FROM 'auth_users.csv' WITH (FORMAT csv, HEADER)"
   psql "$POSTGRES_URL" -c "\copy auth.identities ($(head -1 auth_identities.csv)) FROM 'auth_identities.csv' WITH (FORMAT csv, HEADER)"
   ```
   Restoring into the SAME project: the login rows are usually still there;
   only copy them back if they were lost too. In a NEW project, set up auth
   providers, SMTP, email templates and redirect URLs again.
4. Re-run the role scripts in `db/roles/` (README there) so `fitlog_app`,
   `fitlog_migrate`, `fitlog_django` and `fitlog_backup` get their grants back.
5. Check the data directly in the database (counts of users, workouts,
   meals), then remove `MAINTENANCE_MODE` on Vercel and Render, redeploy,
   check the app, and re-enable the two workflows.
