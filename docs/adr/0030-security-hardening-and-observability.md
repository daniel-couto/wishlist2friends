# ADR-0030: Security hardening and observability for a one-person deployment

- Status: Accepted
- Date: 2026-12-05

## Context

Phase 5 asks for security hardening and observability. The service runs on one Windows notebook
(WSL 2 + Docker Compose) behind a Cloudflare Tunnel, maintained by one person in spare time. Every
control must be cheap to run and must not need attention to stay healthy.

A review of the request path, logging and deployment found:

1. **Secrets in logs.** The default pino serializer logs response headers, so the `set-cookie` of a
   sign-in (the session token) reached the log. Request URLs were logged as sent, including
   share-link and invite tokens (`/v1/shared/{token}`, `/v1/friends/invites/{token}`), password
   reset tokens and `?token=`/`?code=` of e-mail and OAuth links. Anyone reading logs could open a
   private list or take over a session.
2. **Spoofable rate-limit key.** The Android sign-in limiter keyed on `request.ip`, which with
   `trustProxy: true` is the leftmost `x-forwarded-for` entry: a value the client chooses.
   Cloudflare overwrites `cf-connecting-ip`, already configured as `CLIENT_IP_HEADER` for Better Auth.
3. **No Content Security Policy** on the site, and no HSTS.
4. **Containers** ran with default capabilities and unbounded `json-file` logs; request logs (IP
   addresses) had no enforced retention although the data map says at most 30 days.
5. **Backups** were uploaded unencrypted (R2 encrypts at rest, but Cloudflare holds the keys), and
   a failed nightly backup was silent.

## Decision

1. Redact `res.headers["set-cookie"]` and pass every request URL through `redactUrl` (secret path
   segments and the query keys `token`, `code`, `state`, `sig`, `signature`). Tested by running the
   real logger configuration against a request (red before the fix, green after).
2. `clientIp(request, CLIENT_IP_HEADER)` for every per-IP limit.
3. Site-wide CSP in `next.config.ts`: everything from `'self'`, `object-src 'none'`,
   `frame-ancestors 'none'`, `form-action 'self'`, `base-uri 'self'`. Scripts keep
   `'unsafe-inline'`: nonces need per-request rendering, which Partial Prerendering cannot do (Next.js
   CSP guide). Plus HSTS (2 years) and `Cross-Origin-Opener-Policy: same-origin`. An E2E test signs
   up, signs in and creates a list while watching the console for CSP violations.
4. Compose: `no-new-privileges` everywhere, `cap_drop: [ALL]` for the Node services and
   cloudflared (postgres keeps its capabilities for its entrypoint), `json-file` capped at 3 × 10 MB.
   A weekly cron job recreates the app containers, which bounds request logs to 7 days.
5. Backups go through an rclone `crypt` remote (encrypted on the notebook), and `backup.sh` can ping
   a second Healthchecks.io check on success.
6. Observability stays at logs + three external alerts + the Cloudflare dashboard, documented in
   `docs/operations/observability.md` with ready-to-paste `jq` filters. No metrics stack: it would
   be one more thing to keep alive on the same notebook it is meant to watch.

## Consequences

- The CSP does not stop an injected inline script. React escaping and the absence of
  `dangerouslySetInnerHTML` remain the XSS defence; the CSP stops exfiltration to other origins,
  framing and plugin content.
- Losing the rclone crypt passwords makes every backup unreadable; the deploy guide says to keep
  them in a password manager.
- The weekly container recreation costs a few seconds of downtime on Monday at 04:30.
- Not done, candidates for later: `read_only` root filesystems (needs a writable cache path for
  Next.js), Cloudflare rate-limiting rules at the edge, an external penetration test.
