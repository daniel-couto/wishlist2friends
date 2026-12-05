# Phase 0 — Foundation: summary

Date: 2026-12-05

## Done

- Monorepo pnpm 12 + Turborepo 2; Node 26 LTS; TypeScript 6.0 strict (`noUncheckedIndexedAccess`).
- ESLint 10 type-aware + Prettier; dependency-cruiser architecture rules (verified to fail on a deliberate violation).
- `packages/domain`: Result, Money (integer cents), Gtin (GS1 check digit, GTIN-14), Email — with property tests (fast-check).
- `packages/contracts`: Zod 4 schemas + generated `openapi.json` (zod-openapi), RFC 9457 problem format.
- `apps/api`: NestJS 12 + Fastify 5, hexagonal `catalog` module (stores: register/list), Drizzle migrations (pg_trgm, unaccent), JSON logs with correlation id, `/health`, admin-token guard, worker role with pg-boss heartbeat.
- Tests: 68 unit/property/HTTP + 7 integration (Testcontainers, Postgres 19). All green.
- Dockerfile (image built and run against Postgres locally), dev compose, production compose with Cloudflare Tunnel.
- CI (GitHub Actions, actions pinned by SHA): format, build, OpenAPI drift, lint, types, architecture, unit, integration, `pnpm audit`, gitleaks. Dependabot.
- ADRs 0001–0015.

## Assumptions and uncertainties

- [Provável] TypeScript 7 unsupported by typescript-eslint (from its peer range, not an announcement).
- [Provável] Cloudflare named tunnels are free; a domain on Cloudflare DNS is needed.
- [Provável] Money assumes 2 minor digits for every currency handled.
- [Provável] Store domains strip only `www.`; no Public Suffix List yet.
- CI has not run on GitHub yet (repository not created). Everything ran locally with the same commands.

## Open risks / next steps

- Repository must be created by the maintainer; then push and confirm CI green on GitHub.
- Off-site backup for the self-hosted database (before public launch).
- Phase 1: confirm Better Auth against its docs (ADR-0010), web app (Next.js), wishlists, URL extraction with SSRF protection, reservations.

## Commands

See README "Commands".
