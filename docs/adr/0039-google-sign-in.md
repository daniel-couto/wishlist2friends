# ADR-0039: Google sign-in on the web, and accounts that already exist

- Status: Accepted (privacy-policy text pending lawyer review)
- Date: 2026-12-17

## Context

ADR-0010 planned "e-mail/password and Google"; the wiring (Better Auth `socialProviders.google`,
the button, the `GOOGLE_SIGN_IN` flag) shipped in Phase 1 but stayed off, waiting for an OAuth
client. Dan asked to turn it on: less friction, and no confirmation e-mail for people who join
through Google (Outlook files those as junk, see the e-mail deliverability notes).

The risky case is an address that already has an account. Better Auth links Google to it
implicitly. Two attacks to rule out:

- **Pre-account takeover.** Someone registers `victim@gmail.com` with a password, never confirms
  it, and waits. If the victim later signs in with Google and the accounts merge, the attacker's
  password opens the victim's account.
- **Unverified Google address.** A Google account can carry an address Google did not verify; it
  must not open, or be linked to, the account of whoever owns that address.

## Decision

- `account.accountLinking` is spelled out instead of relying on defaults: Google is not a trusted
  provider (link only when Google says `email_verified`), `requireLocalEmailVerified: true` (never
  link to an account whose e-mail was not confirmed), same e-mail only, and the Google profile never
  overwrites the name.
- Google provider `requireEmailVerification: true`: no session for an address nobody verified,
  matching the e-mail/password rule.
- When Google is linked to an account that has a password, the owner gets a "Google conectado"
  e-mail (no name or other data, as every e-mail; ADR-0036).
- The sign-in page explains the failures in Portuguese (`?error=` from Better Auth), including the
  unconfirmed-account case, and shows the terms/privacy notice next to the Google button, because
  the first Google sign-in creates the account.
- Google-only accounts can create a password through "Esqueci minha senha" (Better Auth creates the
  credential row on reset), so losing the Google account does not lock anyone out while they still
  read their mailbox.
- Data stays as in ADR-0034: only the Google subject id, name and e-mail; no photo, no tokens.
  Scopes are the basic `openid email profile`.
- Android keeps e-mail/password for now; Google there needs Credential Manager and an Android
  OAuth client (`GOOGLE_EXTRA_CLIENT_IDS` is already accepted by the API).

## Consequences

- `test/integration/google-sign-in.test.ts` runs the real OAuth callback against a fake Google
  (local key, mocked token and JWKS endpoints) and pins each rule above; turning either
  verification flag off makes it fail.
- Someone who registered with a password but never confirmed it cannot use Google until they
  confirm (the page says how). Unconfirmed sign-ups are purged after 7 days anyway.
- The privacy policy names Google as the identity provider, acting as an independent controller of
  its own sign-in records [to confirm in the lawyer review].
- Dan creates and owns the Google OAuth client (deploy guide § 8). Google deletes clients unused for
  6 months.
