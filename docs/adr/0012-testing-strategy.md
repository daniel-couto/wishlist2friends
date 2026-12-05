# 0012. Testing strategy

Date: 2026-12-05 · Status: Accepted

**Decision.**

- Vitest 5 everywhere in TS; fast-check 4 for property tests (Money, Gtin, later URL/title normalization).
- Unit tests for domain and use cases with in-memory adapters.
- Each repository port has a shared contract suite run against the in-memory double (unit) and the Drizzle adapter on real Postgres via Testcontainers 12 (integration), so doubles cannot drift.
- HTTP tests through `fastify.inject()` (no network) cover validation, auth, error format and OpenAPI route coverage.
- NestJS under Vitest uses SWC (`unplugin-swc`) because esbuild does not emit decorator metadata.
- Playwright for web flows (Phase 1); JUnit/Turbine/Compose tests for Android (Phase 4).
- No test hits the internet; extractor tests use saved fixtures.

**Consequences.** Integration tests need Docker (available on GitHub-hosted Ubuntu runners).
