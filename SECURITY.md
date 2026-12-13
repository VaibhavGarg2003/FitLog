# Security policy

FitLog stores people's weight, meals, workouts and private messages. Reports of security problems are welcome and taken seriously.

## Reporting a vulnerability

Please report privately. Do not open a public issue for a security problem.

- **Preferred:** use GitHub's private form: **Security → Report a vulnerability** on this repository.
- **Or by email:** the address is published at [`/.well-known/security.txt`](https://myfitlog.vaibhav03.codes/.well-known/security.txt) on the live site.

Include what you found, how to reproduce it, and what an attacker could do with it.

## What to expect

FitLog is built and run by one person, so these are honest targets, not a service-level agreement.

| Step | Target |
|---|---|
| Acknowledge your report | within 3 days |
| First assessment (is it real, how bad) | within 7 days |
| Fix or mitigation for a serious issue | as fast as possible; you will be kept informed |

You will be credited in the fix if you would like to be. There is no paid bounty.

## Rules for testing

- Test only against **your own account**. Never access, change or delete another person's data.
- No denial-of-service, load testing, spam or social engineering.
- If you come across someone else's data by accident, stop, do not keep a copy, and say so in your report.
- Give a reasonable time for a fix before publishing details.

Research that follows these rules will not be met with legal action.

## In scope

- The web app and its API (this repository), deployed at `https://myfitlog.vaibhav03.codes`.
- The sharing and live-chat service, [`fitlog-django`](https://github.com/VaibhavGarg2003/fitlog-django).

Problems in the platforms underneath (Vercel, Supabase, Render, Cloudflare, Sentry, Upstash) should go to those companies.

## How incidents are handled

The steps followed when something does go wrong, including who is told and when, are written down in [docs/INCIDENT_RESPONSE.md](docs/INCIDENT_RESPONSE.md).
