# 0010. Authentication approach

Date: 2026-12-05 · Status: Proposed — to be confirmed at the start of Phase 1

**Context.** Login with Google and e-mail; browser sessions in `HttpOnly`, `Secure`, `SameSite` cookies; Android with short-lived tokens and rotating refresh tokens; Argon2id for passwords.

**Provisional decision.** Better Auth 1.7 (sessions stored in Postgres, Google provider, e-mail/password with configurable hashing, magic link plugin), mounted in the api. Phase 1 must verify against its documentation: Fastify/Nest integration, Drizzle adapter, Argon2id support, and a bearer/refresh flow suitable for Android. If any is missing, fall back to our own session tables + `@node-rs/argon2` and Google ID-token verification.

**Until then.** Admin-only endpoints are protected by a static `ADMIN_TOKEN` (≥ 32 chars, constant-time compare). It is not a user login.
