# 0005. NestJS + Fastify, hexagonal modules checked by dependency-cruiser

Date: 2026-12-05 · Status: Accepted

**Context.** One maintainer needs a backend structure that stays consistent without discipline alone.

**Decision.**

- NestJS 12 with the Fastify adapter (`@nestjs/platform-fastify` 12.6.3, Fastify 5).
- Modules by business area (`identity`, `catalog`, `pricing`, `wishlist`, `social`, `pool`), each with `domain/`, `application/` (use cases + output ports), `infrastructure/` (adapters), `interface/` (HTTP controllers, job handlers).
- Use cases are plain classes without Nest decorators; each module's `*.module.ts` wires them with factories. So `domain/` and `application/` never import a framework.
- Framework-free primitives used by several apps live in `packages/domain` (Money, Gtin, Email, Result). `apps/api/src/shared/kernel` holds framework-free ports shared by modules (Clock, IdGenerator).
- `.dependency-cruiser.cjs` enforces: pure domain, application depends only inward, no cross-module imports, no circular dependencies, no test code in production. CI fails on violation. The rules were checked to fail on a deliberate violation.

**Alternatives.** Fastify or Hono without Nest: lighter, but every structural decision becomes ad hoc; DI and modules give one obvious place for wiring and test overrides.

**Consequences.** More files per feature (port + adapter + use case). Expected business failures are returned as `Result` values, not thrown.
