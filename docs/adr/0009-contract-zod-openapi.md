# 0009. Zod schemas as the HTTP contract; OpenAPI generated from them

Date: 2026-12-05 · Status: Accepted

**Context.** Web (TS) and Android (Kotlin) must share one contract. The usual Nest route, `@nestjs/swagger` + class-validator DTOs, would duplicate the Zod schemas the web forms need; `nestjs-zod` 5.6 only supports Nest ≤ 11 [Certeza: peerDependencies].

**Decision.** `packages/contracts` holds Zod 4 schemas and builds `openapi.json` with `zod-openapi` 6. The api validates input with the same schemas (`ZodValidationPipe`). Tests check that every OpenAPI route is served by the api and that responses parse with the schemas. CI fails if the committed `openapi.json` is out of date. Errors use RFC 9457 problem details. Android will generate its Kotlin client from `openapi.json` (Phase 4).

**Alternatives.** Code-first decorators (duplicate schemas); hand-written OpenAPI (drifts).

**Consequences.** Routes are declared in two places (controller and `openapi.ts`); the route-coverage test catches a mismatch.
