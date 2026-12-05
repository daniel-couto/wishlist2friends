# 0025. Android sign-in: short-lived access tokens and rotating refresh tokens

Date: 2026-12-05 · Status: Accepted (completes the Phase 4 part of ADR-0010)

**Context.** ADR-0010 deferred the Android token flow. The requirement is short-lived access tokens and rotating refresh tokens. Better Auth 1.7.29 offers:

- a `bearer` plugin, which uses the session token itself (30 days) as the bearer;
- a `jwt` plugin, which derives a JWT from a session.

Neither rotates refresh tokens [Certeza: plugin types in `better-auth/dist/plugins`].

**Decision.** This is our own small layer on top of Better Auth sessions (identity module, `MobileTokens`):

- **Sign-in.** `POST /v1/mobile/sign-in` calls Better Auth's `signInEmail` server API, so password hashing, e-mail verification and the `sessions` row stay Better Auth's.
  - The client gets a pair: an **access token** (HS256 JWT, 15 min, `sid` = session id) and an opaque **refresh token** (256 bits; only its SHA-256 is stored).
  - The access-token key comes from `BETTER_AUTH_SECRET` via HKDF with its own label, so there is no new secret to configure.
- **Every request** with `Authorization: Bearer` verifies the JWT, then checks that the session still exists. Signing out, deleting the account or detecting theft therefore takes effect at once, not after 15 minutes. A malformed bearer header is a 401 and never falls back to cookies.
- **Refresh rotation** (`POST /v1/mobile/token`). Each refresh token works once. Concurrent refreshes race on an `UPDATE … WHERE used_at IS NULL`. Presenting a spent token deletes the session, which signs out every token of that device (reuse detection, as in RFC 9700, "Refresh Token Protection").
  - Refresh tokens live 30 days, and the session slides with each refresh, like the web cookie.
- **Sign-out** (`POST /v1/mobile/sign-out`) deletes the session.
- **Rate limits.** Sign-in allows 5 attempts per minute per IP and per e-mail. Errors keep Better Auth's codes (`INVALID_EMAIL_OR_PASSWORD`, `EMAIL_NOT_VERIFIED`).
- **Re-authentication for Pix changes** works as on the web. A fresh sign-in creates a new session, and its `createdAt` is what the 10-minute check reads.
- **Google sign-in on Android** (Credential Manager ID token → Better Auth `idToken` sign-in) is left for later. It needs an Android OAuth client in Google Cloud, which is the maintainer's account (rule 9).

**Consequences.** There is one DB lookup per bearer request (an indexed primary key), which is cheap at this scale. The web keeps cookies and never sees tokens. The app must keep the refresh token in encrypted storage.

**Alternatives.**

- Better Auth's `bearer` plugin alone was rejected: its token is long-lived and does not rotate.
- The `jwt` plugin plus a session token as the refresh credential was rejected: still no rotation and no reuse detection.
