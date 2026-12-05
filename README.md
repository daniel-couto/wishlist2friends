# Wishlist2Friends

Free wishlist to share with friends. No ads, no payment processing. Web + Android.

Status: **Phase 0 (foundation)** — monorepo, tooling, CI, hexagonal api skeleton with one example module (`catalog/stores`). See [docs/adr](docs/adr/README.md) for decisions.

## Layout

```
apps/api            NestJS + Fastify. One image, two roles: ROLE=api | ROLE=worker
packages/domain     Framework-free primitives (Money, Gtin, Email, Result)
packages/contracts  Zod schemas for the HTTP contract + generated openapi.json
packages/config     Shared tsconfig
infra/              docker-compose.yml (dev) and deploy/compose.yml (production)
docs/adr            Architecture decision records
docs/privacy        LGPD data map
```

Inside `apps/api/src/modules/<module>/`: `domain/` → `application/` → `infrastructure/` + `interface/`. Dependency direction is enforced by `pnpm arch:check`.

## Setup (≈ 5 minutes)

Requirements: Node.js 26 LTS (`.nvmrc`), pnpm 12 (`corepack enable` or `npm i -g pnpm@12`), Docker.

```bash
pnpm install
pnpm db:up                                  # Postgres 19 on 127.0.0.1:5432
cp apps/api/.env.example apps/api/.env      # set ADMIN_TOKEN (openssl rand -hex 32)
pnpm build
pnpm --filter @w2f/api db:migrate
pnpm --filter @w2f/api dev                  # http://localhost:3001/health
```

Worker (separate terminal): `cd apps/api && ROLE=worker pnpm dev`.

Try it:

```bash
curl localhost:3001/health
curl -X POST localhost:3001/v1/stores -H 'content-type: application/json' \
  -H "x-admin-token: $ADMIN_TOKEN" -d '{"domain":"www.loja.com.br","name":"Loja"}'
curl localhost:3001/v1/stores
```

## Commands

| Command                                            | What it does                                                                     |
| -------------------------------------------------- | -------------------------------------------------------------------------------- |
| `pnpm build`                                       | Builds packages, regenerates `packages/contracts/openapi.json`, compiles the api |
| `pnpm lint` / `pnpm typecheck`                     | ESLint (type-aware) / `tsc --noEmit` in every workspace                          |
| `pnpm test`                                        | Unit, property and HTTP tests (no Docker needed)                                 |
| `pnpm test:integration`                            | Postgres integration tests with Testcontainers (needs Docker)                    |
| `pnpm arch:check`                                  | Architecture rules (dependency-cruiser)                                          |
| `pnpm format` / `pnpm format:check`                | Prettier                                                                         |
| `pnpm --filter @w2f/api db:generate`               | New SQL migration from schema changes                                            |
| `pnpm --filter @w2f/api db:migrate`                | Apply migrations (needs a build first)                                           |
| `docker build -f apps/api/Dockerfile -t w2f-api .` | Production image                                                                 |

## Production

Self-hosted with Docker Compose behind Cloudflare Tunnel: see [ADR-0011](docs/adr/0011-hosting-self-hosted-notebook.md) and `infra/deploy/`.

## Conventions

- Code, commits (Conventional Commits) and technical docs in English; UI text in pt-BR, ready for i18n.
- Money is integer cents + ISO 4217 currency, never float.
- Expected business failures are `Result` values; exceptions are for bugs and infrastructure faults.
