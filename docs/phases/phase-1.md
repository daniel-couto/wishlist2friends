# Phase 1 — Web MVP: summary

Date: 2026-12-05

## Done

- **Accounts** (Better Auth, ADR-0010): e-mail + password (Argon2id), required e-mail confirmation, password reset, optional Google sign-in, rate limits, cross-site write protection, sessions in first-party `HttpOnly` cookies.
- **Wishlists**: create/edit/delete lists and items, priority, desired quantity, notes; visibility private / link (friends arrives in Phase 3); share link with rotation; opt-in indexing.
- **Add by URL** (ADR-0018): JSON-LD → Open Graph → meta extraction behind an SSRF-safe client (DNS pinning, public-unicast only, revalidated redirects, size/time/type caps), robots.txt, per-domain and per-user limits, signed image proxy. The user reviews and edits before saving; failures fall back to the manual form.
- **Shared page** `/l/<token>`: friends reserve in secret; concurrent reservations cannot exceed the desired quantity; the owner sees nothing unless they opt in to totals (ADR-0016).
- **LGPD**: data export (JSON) and account deletion with e-mailed confirmation; data map updated.
- **Web** (ADR-0017): Next.js 16.5, same-origin rewrites, pt-BR copy in one typed dictionary, hand-written accessible components.
- **Operations**: worker pings Healthchecks.io; `/health` reachable through the site for UptimeRobot; client IP taken from `cf-connecting-ip` in production; web Docker image; production compose with web; R2 backup script; Windows/WSL 2 deploy guide (ADR-0019).
- **Tests**: 90 api unit/HTTP, 25 api integration (Testcontainers), 37 domain, 17 extractors, 3 contracts, 16 web unit, 6 end-to-end scenarios with axe accessibility checks. CI gains an E2E job.

## Pending

- **Decision for Dan: e-mail sending provider (SMTP).** Required before public launch because sign-up needs e-mail confirmation.
- Buy the domain and set up the tunnel, monitors and backups following `docs/deploy/windows-notebook.md` (steps on the notebook; I cannot run them from here).
- Real-store HTML fixtures for the extractors (the build environment cannot reach stores).
- Content-Security-Policy with nonces (Phase 5); PWA (Phase 5).
- Android token flow (Phase 4, ADR-0010).

## Risks

- Stores that render prices with JavaScript or block bots give partial data; the manual form covers it.
- WSL staying alive after logoff relies on the scheduled `sleep infinity` task [Provável]; confirm on the notebook.
- Free e-mail tiers (≈100–300/day) cap sign-ups per day; fine at launch scale.

## Assumptions

- [Certeza] Next.js 16.5 requires session reads inside `<Suspense>` with Cache Components (from its bundled docs; the build enforces it).
- [Certeza] Next's rewrite proxy forwards client headers unchanged and adds only `x-forwarded-host` (read from its source), so `cf-connecting-ip` reaches the api.
- [Provável] Free tiers seen on 2026-12-05: Brevo ≈300 e-mails/day; Resend 100/day, 3,000/month; Mailjet 200/day.
- [Chute] The web image (≈300 MB) can shrink later; not a priority on a home server.

## Commands

```bash
pnpm install && pnpm build
pnpm lint && pnpm typecheck && pnpm arch:check && pnpm test
pnpm test:integration                       # Docker
pnpm db:up && node --env-file=apps/api/.env apps/api/dist/shared/db/migrate.js
pnpm --filter @w2f/web test:e2e             # PW_CHANNEL=chrome to use installed Chrome
```
