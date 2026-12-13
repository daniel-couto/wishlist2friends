# ADR-0034: Data minimization and retention limits

- Status: Accepted
- Date: 2026-12-06

## Context

LGPD art. 6, III (necessity) asks for the minimum data needed for each purpose, and art. 15–16
for deletion once the purpose ends. An inventory of everything the service stores (Postgres, logs,
backups, the Android app, Cloudflare and Brevo; see `docs/privacy/data-map.md`) found data that is
stored but never read, and data with no end date:

- Better Auth keeps the IP address and user agent on every session, and Google's OAuth access,
  refresh and id tokens plus the profile photo URL. Nothing reads them: there is no session list
  screen, rate limiting runs in memory, and the app never calls Google after sign-in.
- Request logs carried the IP, every header (user agent, referer) and the remote port.
- Expired sessions, verification links, Android refresh tokens and friend invites were never deleted.
- Sign-ups never confirmed kept the e-mail address forever.
- Resolved reports and the Pix change history had no limit.
- Pix details accepted CPF, phone and e-mail keys, which every friend and anyone with a list link
  sees.
- Brevo, by default, stores transactional logs with no time limit and keeps a preview of each
  e-mail's content, which includes one-time links.

Signing requests with a token tied to the e-mail was considered and dropped: e-mail confirmation
already proves control of the address, and an extra token would be one more secret to store.

## Decision

1. **Do not store what is not read.** Better Auth database hooks blank `sessions.ip_address`,
   `sessions.user_agent`, the OAuth token columns of `accounts` and `users.image` on every create
   and update. The columns stay because Better Auth's schema declares them. Migration 0007 clears
   existing values.
2. **Request logs** keep only request id, method, path (tokens redacted, as before) and status.
   No IP, headers or port. Docker rotation keeps them at most 7 days (ADR-0030). If an incident
   needs an attacker's IP, Cloudflare's Security Events have it.
3. **Daily purge** (`privacy.purge-expired`, 03:17 UTC, worker) deletes: expired sessions (and
   their Android refresh tokens), expired refresh tokens, verification links and friend invites;
   accounts whose e-mail was not confirmed within 7 days; reports 180 days after resolution; Pix
   change history older than 12 months, except each user's newest row, which detects the next key
   swap. Limits live in `modules/privacy/domain/retention-policy.ts`.
4. **Pix keys:** new details accept only random keys (`pix_key_type_not_accepted` otherwise).
   CNPJ is refused as well (Dan, 2026-12-06): pools are gifts between friends, not a channel for
   businesses. Details saved earlier keep working until changed or removed. The app never asks for
   CPF or any identity document.
5. **The console mailer is refused in production** (`NODE_ENV=production` with
   `MAIL_TRANSPORT=console` fails at start), since it writes whole e-mails, links included, to the
   log.
6. **Brevo** is set to _Never store previews_ and to delete transactional logs after 1 month (the
   shortest it allows). This is a deploy-guide step, not code. _Superseded by ADR-0036: the
   provider is now Resend, which keeps content for 30 days and has no tracking by default._

## Consequences

- Investigating abuse relies on Cloudflare's dashboard instead of our logs.
- The data export still lists sessions, now without IP or user agent.
- A user with a CPF, phone or e-mail key must create a random key at their bank to change it.
- Brevo still rewrites links for click tracking on the free plan, so one-time links pass through
  its redirector [Provável: reported by users on Brevo's community, no setting to turn it off
  below the Enterprise plan]. The links are short-lived and single-use. Switching providers is
  the fix if this becomes unacceptable.
- Marco Civil da Internet art. 15 obliges providers organized as a company, with economic purpose,
  to keep access logs (IP, date and time) for 6 months. The service today is run by a natural
  person, free and without economic purpose, so this ADR assumes the duty does not apply
  [Provável, pending the lawyer's review]. If that changes, access logs must come back, with a
  6-month limit, which reverses item 2.
