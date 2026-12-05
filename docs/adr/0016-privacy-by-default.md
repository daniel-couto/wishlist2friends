# 0016. Privacy by default: list visibility, secret reservations, data export and erasure

Date: 2026-12-05 · Status: Accepted

**Context.** Gift lists are personal; the surprise depends on the owner not seeing who bought what; LGPD gives users rights of access and erasure.

**Decision.**

- A new list is `private`, not indexable and does not reveal reservations. `link` lists get a random 128-bit share token (base64url); rotating it revokes the old link at once. `friends` arrives in Phase 3.
- Share-link pages and API responses carry `noindex` (meta tag, `X-Robots-Tag`) unless the owner opts in, `Referrer-Policy: no-referrer` (the token is the only secret) and `Cache-Control: private, no-store`.
- Reservations are stored per (item, user). Friends see totals and their own reservation. The owner sees nothing by default; with `revealReservationsToOwner` they see totals, never who. The shared page hides reservation numbers when the viewer is the owner. The rule lives in the domain (`reservedQuantityVisibleToOwner`) and is covered by unit and integration tests.
- Reserving is a transaction with `SELECT … FOR UPDATE` on the item, so concurrent friends cannot exceed the desired quantity (integration test with 5 concurrent requests).
- Someone else's list answers 404, never 403, so ids cannot be probed (IDOR).
- `GET /v1/me/export` returns every row we hold about the user as JSON, without secrets (password hashes, session tokens).
- Deletion: e-mailed confirmation, then the user row is deleted and foreign keys cascade to lists, items, reservations, sessions and accounts. Backups expire on their own rotation (see the deploy guide).

**Consequences.** The owner cannot see reservations even when they would like to, unless they opt in; that is the product's point. The data map is kept in `docs/privacy/data-map.md`.
