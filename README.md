# Wishlist2Friends

Free wishlist to share with friends. No ads, no payment processing. Web + Android.

Status: **Phase 5 (launch readiness)**: installable site, accessibility sweep, privacy policy and terms, security hardening, Play Store release builds ([summary](docs/phases/phase-5.md)). Before that, phase 4 (Android app) — web MVP (accounts, wishlists, add by link, secret reservations, LGPD export/deletion), catalog and prices (matching, offers, daily price checks, history, price-drop alerts), and now friendships by invite link and pools ("vaquinhas") where friends pay the owner directly by Pix and the app only records declarations: it never moves money. The Android app (Kotlin, Compose) covers sign-in, lists, adding products through the share sheet, friends, reservations and pools, with an offline read cache. See [docs/adr](docs/adr/README.md) for decisions and [docs/phases](docs/phases) for phase summaries.

## Layout

```
apps/api            NestJS + Fastify. One image, two roles: ROLE=api | ROLE=worker
apps/web            Next.js 16 (App Router). Proxies /v1 and /api/auth to the api (same origin)
apps/android        Kotlin + Jetpack Compose app (Gradle; see docs/phases/phase-4.md)
packages/extractors Product data from HTML (JSON-LD, Open Graph, meta)
packages/domain     Framework-free primitives (Money, Gtin, Email, Result)
packages/contracts  Zod schemas for the HTTP contract + generated openapi.json
packages/config     Shared tsconfig
infra/              docker-compose.yml (dev) and deploy/compose.yml (production)
docs/adr            Architecture decision records
docs/privacy        LGPD data map
docs/deploy         Production guide (Windows notebook + Cloudflare Tunnel)
```

Inside `apps/api/src/modules/<module>/`: `domain/` → `application/` → `infrastructure/` + `interface/`. Dependency direction is enforced by `pnpm arch:check`.

## Setup (≈ 5 minutes)

Requirements: Node.js 26 LTS (`.nvmrc`), pnpm 12 (`corepack enable` or `npm i -g pnpm@12`), Docker.

```bash
pnpm install
pnpm db:up                                  # Postgres 19 on 127.0.0.1:5432
cp apps/api/.env.example apps/api/.env      # set the secrets (openssl rand -hex 32)
pnpm build
pnpm --filter @w2f/api db:migrate
pnpm --filter @w2f/api dev                  # api on http://localhost:3001/health
pnpm --filter @w2f/web dev                  # site on http://localhost:3000
```

Open http://localhost:3000, create an account and copy the confirmation link printed by the api
terminal (`MAIL_TRANSPORT=console` prints e-mails instead of sending them).

Worker (separate terminal): `cd apps/api && ROLE=worker pnpm dev`.

## Commands

| Command                                            | What it does                                                                                                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm build`                                       | Builds packages, regenerates `packages/contracts/openapi.json`, compiles the api                                                               |
| `pnpm lint` / `pnpm typecheck`                     | ESLint (type-aware) / `tsc --noEmit` in every workspace                                                                                        |
| `pnpm test`                                        | Unit, property and HTTP tests (no Docker needed)                                                                                               |
| `pnpm test:integration`                            | Postgres integration tests with Testcontainers (needs Docker)                                                                                  |
| `pnpm arch:check`                                  | Architecture rules (dependency-cruiser)                                                                                                        |
| `pnpm --filter @w2f/web test:e2e`                  | Playwright end-to-end + axe accessibility checks (needs Postgres, a build, and a migrated database; `PW_CHANNEL=chrome` uses installed Chrome) |
| `pnpm format` / `pnpm format:check`                | Prettier                                                                                                                                       |
| `pnpm --filter @w2f/api db:generate`               | New SQL migration from schema changes                                                                                                          |
| `pnpm --filter @w2f/api db:migrate`                | Apply migrations (needs a build first)                                                                                                         |
| `docker build -f apps/api/Dockerfile -t w2f-api .` | Production image (api and worker)                                                                                                              |
| `docker build -f apps/web/Dockerfile -t w2f-web .` | Production image (web)                                                                                                                         |

## Production

Self-hosted with Docker Compose behind Cloudflare Tunnel on a Windows notebook (WSL 2): step-by-step in [docs/deploy/windows-notebook.md](docs/deploy/windows-notebook.md); decisions in [ADR-0011](docs/adr/0011-hosting-self-hosted-notebook.md) and [ADR-0019](docs/adr/0019-windows-host.md).

## Conventions

- Code, commits (Conventional Commits) and technical docs in English; UI text in pt-BR, ready for i18n.
- Money is integer cents + ISO 4217 currency, never float.
- Expected business failures are `Result` values; exceptions are for bugs and infrastructure faults.
