# Phase 3 — Friends and pools: summary

Date: 2026-12-05

## Done

- **Friendships** (ADR-0023):
  - Single-use invite links, valid for 7 days, stored as a hash.
  - Friends list, and removal by either person.
  - `friends` lists are visible to friends; `link` lists are visible to friends and to anyone with the link.
  - Friends can reserve gifts the same way as through the link.
  - One access check (`ListAccessResolver`) covers lists, reservations, pools and reports. It answers 404 when the viewer has no access.
- **Pix and BR Code** (ADR-0024):
  - Pix key validation (random, e-mail, phone, CPF and CNPJ, with check digits).
  - Static BR Code per the Central Bank manual v2.10.0, tested byte for byte against the manual's example.
  - QR code drawn as server-side SVG.
- **Pools**:
  - One pool per item, and only once the owner has Pix details.
  - Friends declare an amount, an optional message and whether they stay anonymous. The owner confirms, rejects or corrects.
  - Contributors can withdraw until the owner confirms. The owner can close and reopen the pool.
  - Declared and confirmed amounts are shown separately.
- **Fraud mitigation** when the Pix key changes:
  - A sign-in from the last 10 minutes is required.
  - The owner gets an e-mail for every change.
  - Contributors see a 24-hour warning after a key swap.
  - The change history stores masked keys only.
  - The no-intermediation notice appears next to every Pix key.
  - Lists can be reported and suspended (admin endpoints).
- **LGPD**: the data map covers every new table, and the export includes friends, Pix details and history, pools, declarations and reports.
- **Web**: `/amigos`, `/amigos/[id]`, `/amigos/listas/[id]`, `/convite/[token]` and `/conta/pix`; the owner's pool panel; the friend pool panel with QR code and "copia e cola"; the report form; and sign-up that returns to the invite.
- **Tests**:
  - API: 129 unit/HTTP and 38 integration tests, including IDOR checks for every new route.
  - Domain: 59 tests (BR Code, CRC and CPF property tests).
  - Web: 16 unit tests and 8 E2E scenarios with axe checks.
  - The E2E suite gives each simulated person its own client IP, so the auth rate limits (5 sign-ins per minute per IP) still apply in tests.

## Pending

- **Lawyer review** before public launch, covering the payment-institution question and LGPD (ADR-0024 [Provável]).
- Terms of use and privacy policy in plain language (Phase 5). They must repeat that the app never moves money.
- Admin screen for reports (today: `curl` with `ADMIN_TOKEN`).
- E-mail to the owner on a new declaration (optional; not in the prompt).
- Still from Phase 1:
  - SMTP provider choice. The Pix-change e-mails also depend on it.
  - Domain.
  - Notebook setup.

## Risks

- Declarations are self-reported. The app cannot verify payments, and the UI says so.
- In-memory rate limiters reset on restart.
- Anonymity is only within the app: the bank receipt may show the payer's name (the UI warns about this).

## Assumptions

- [Certeza] BR Code layout and CRC parameters come from the Central Bank manual v2.10.0. Our output equals its static example exactly.
- [Provável] Without any money flow the app is not a payment institution (Lei 12.865/2013). This is not legal advice.
- [Provável] A QR code without an amount is the better fit for pools: one code serves every payer, and payers choose the amount.
- [Chute] Twenty invites and 10 reports per user per day are generous enough for real use and low enough to slow abuse.

## Commands

```bash
pnpm install && pnpm build
pnpm lint && pnpm typecheck && pnpm arch:check && pnpm test
pnpm test:integration                       # Docker
pnpm db:up && node --env-file=apps/api/.env apps/api/dist/shared/db/migrate.js
pnpm --filter @w2f/web test:e2e             # PW_CHANNEL=chrome to use installed Chrome
# Moderation (maintainer):
curl -H "x-admin-token: $ADMIN_TOKEN" https://<domain>/v1/admin/reports
curl -X POST -H "x-admin-token: $ADMIN_TOKEN" -H 'content-type: application/json' \
  -d '{"reason":"fraude"}' https://<domain>/v1/admin/wishlists/<id>/suspend
```
