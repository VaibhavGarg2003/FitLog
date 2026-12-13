# Incident response runbook

What to do when something goes wrong with FitLog's security or its users' data. Written for the one person who runs the service, to be followed under stress: short steps, in order.

It also covers two related duties: answering a user complaint, and reviewing a chat report.

> The legal deadlines below are a summary, not legal advice. Check the current rules before relying on them, and get a lawyer's help for anything serious.

## 1. What counts as an incident

| Level | Meaning | Examples |
|---|---|---|
| **1 — Breach** | Personal data was, or may have been, seen, changed or lost by someone who should not have it | A leaked database password; one user able to read another's logs or chats; a stolen laptop with production credentials |
| **2 — Exposure without evidence of access** | A weakness that would allow the above, with no sign it was used | A secret committed to the public repository; a route missing its sign-in check |
| **3 — Availability** | The app is down or losing writes, with no data exposed | Database unreachable; sign-in failing for everyone |

Treat an incident as Level 1 until you can show it is not.

## 2. The first hour

Work down the list. Write down the time of each step as you go (section 6).

1. **Stop the bleeding before you investigate.**
   - A leaked or suspected secret: rotate it now (section 3).
   - A hole in chat or buddies: set `CHAT_WRITES_PAUSED=true` on Vercel and redeploy. New chats and messages stop; reading still works.
   - A hole in one route: revert the commit on `main`, or roll back to the last good deployment in Vercel (Deployments → ⋯ → Promote to Production).
   - A compromised account: end its sessions, as `postgres` in the Supabase SQL editor: `DELETE FROM auth.sessions WHERE user_id = '<user id>';`. An access token already issued stays valid until it expires (up to an hour).
2. **Keep the evidence.** Do not delete logs or rows. Export the Vercel and Render logs for the period (they expire within days), and note the Sentry issue links.
3. **Work out what was affected.** Which tables, which users, from when to when. The database roles limit the damage and tell you where to look:
   - `fitlog_app` (the Vercel runtime) can read and write application rows but cannot change the schema or delete users.
   - `fitlog_migrate` owns the schema.
   - `postgres` can do anything, and is meant to be used by hand only.
4. **Decide the level** (section 1), and whether to notify (section 4).

## 3. Rotating secrets

Rotate the secret at its source, update it everywhere it is used, then redeploy. A changed environment variable does nothing until the next deployment.

| Secret | Rotate at | Used by |
|---|---|---|
| `DATABASE_URL` (role `fitlog_app`) | Supabase SQL editor: `ALTER ROLE fitlog_app PASSWORD '…'` | Vercel |
| `DIRECT_URL` (role `fitlog_migrate`) | `ALTER ROLE fitlog_migrate PASSWORD '…'` | Local migration runs only |
| `ACCOUNT_DELETION_DATABASE_URL` (role `fitlog_deleter`) | `ALTER ROLE fitlog_deleter PASSWORD '…'` | Vercel |
| Django's database URL | `ALTER ROLE … PASSWORD '…'` for the role it uses | Render |
| `postgres` password | Supabase → Project Settings → Database | Password manager only |
| Supabase API keys | Supabase → Project Settings → API | Vercel, Render |
| `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` | Each provider's console | Vercel |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash console | Vercel |
| `CRON_SECRET` | Generate a new random value | Vercel, GitHub Actions secrets |
| `CHAT_WS_TICKET_SECRET`, `CHAT_RELAY_SECRET` | Generate new random values (two different ones) | Vercel **and** Render, identical on both |
| `SENTRY_AUTH_TOKEN` | Sentry → Settings → Auth Tokens | Vercel (build) |
| Turnstile secret key | Cloudflare dashboard | Supabase → Authentication → CAPTCHA |
| Django admin password | `python manage.py changepassword <user>` | Password manager only |

If a secret was pushed to GitHub, rotating it is the fix. Removing the commit afterwards is tidying, not security: assume it was copied the moment it was public.

## 4. Who to tell, and when

**Notify for every Level 1 incident.** For Level 2, notify if you cannot rule out that the weakness was used.

| Who | When | How |
|---|---|---|
| **Affected users** | Without delay, once you know who they are | Email from the contact address, in plain words (template below) |
| **Data Protection Board of India** (users in India) | Without delay, with a fuller report within 72 hours of becoming aware | The Board's online portal |
| **A European regulator** (only if EU or UK users are affected) | Within 72 hours of becoming aware, unless the breach is unlikely to put anyone at risk | The regulator's breach form |
| **The provider involved** (Supabase, Vercel, Render…) | As soon as you suspect their platform is part of it | Their support channel |

What to tell users:

```
Subject: Security notice about your FitLog account

What happened: <one or two plain sentences, with dates>
What data was involved: <e.g. your email address and weight logs. Not your password.>
What I have done: <the fix, and what was reset>
What you should do: <e.g. change your password; nothing if nothing is needed>
How to reach me: <contact address>

I am sorry this happened.
```

Say what you know and what you do not yet know. Do not wait for a complete picture before the first message.

## 5. Afterwards

Within a week, write a short review and keep it with the incident record:

- What happened, in order, with times.
- How it was noticed, and how long that took.
- The cause. Aim at the system, not at a mistake someone made.
- What changes so it cannot happen the same way again: a test, a check in CI, a narrower database grant, an alert.

If the fix changes what data is collected or who handles it, update the Privacy Policy and bump `LEGAL_VERSION` in [lib/legal/config.ts](../lib/legal/config.ts).

## 6. Incident record

Copy this for each incident and keep it somewhere private. Do not commit it to this repository.

```
Incident:            <short name>
Level:               1 / 2 / 3
Noticed at:          <time, time zone>     by: <how>
Started at:          <best estimate>
Contained at:        <time>
What was affected:   <tables, features>
Who was affected:    <number of users, how identified>
Secrets rotated:     <list, with times>
Users notified:      <time, how many>
Regulator notified:  <time, reference number>  or: not required because <reason>
Cause:
Fix:
Follow-up actions:
```

## 7. Complaints from users (grievances)

The [Terms](https://myfitlog.vaibhav03.codes/terms#complaints) promise these response times, which follow India's intermediary rules:

| Complaint | Acknowledge | Resolve |
|---|---|---|
| Any complaint, including a privacy request | within 24 hours | within 15 days |
| Content that shows a person's private body or a sexual act, or impersonates them | — | act within 24 hours |
| A privacy request (copy, correction, deletion) | within 24 hours | within 30 days at most |

Check the contact mailbox daily. Reply even when the answer is "I am looking into it".

A deletion request from someone who cannot sign in: confirm they control the account's email address (reply to that address and wait for their answer), then delete the account.

## 8. Reviewing chat reports

Users can report a buddy from the chat screen. Reports are rows in `user_reports` and are deleted automatically after 90 days. There is no admin screen: review them in the Supabase SQL editor at least once a week, and the same day if a complaint email mentions one.

```sql
-- Open reports, oldest first
SELECT id, created_at, reason, details, evidence, reporter_id, reported_user_id
FROM user_reports
WHERE status = 'OPEN'
ORDER BY created_at;

-- Mark one as handled
UPDATE user_reports SET status = 'REVIEWED' WHERE id = '<report id>';
```

`evidence` is a copy of the reported message taken when the report was made, so it survives even if the conversation is later deleted.

What you can do about a report:

- **Nothing needed:** mark it reviewed.
- **Break the connection:** the reporter can already block the other person, which stops all contact.
- **Remove an account that breaks the [chat rules](https://myfitlog.vaibhav03.codes/terms#chat):** delete it with the account-deletion function, as `postgres`: `SELECT private.delete_user_account('<user id>'::uuid);`
- **Something illegal or dangerous:** keep the evidence, do not delete the row, and get advice before doing anything else.
