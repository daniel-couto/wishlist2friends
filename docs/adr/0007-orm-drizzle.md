# 0007. Drizzle ORM behind repositories

Date: 2026-12-05 · Status: Accepted

**Context.** Criteria: explicit SQL, versioned migrations, types, `pg_trgm` support, and a domain independent of the ORM.

**Decision.** Drizzle ORM 0.45.4 + drizzle-kit 0.31.11 with node-postgres (`pg` 8.23). Schemas live in each module's `infrastructure/`; SQL migrations are generated into `apps/api/drizzle/` and committed. Raw SQL (e.g. `similarity()` from pg_trgm) goes through the `sql` template. Repositories map rows to domain entities; nothing outside `infrastructure/` imports Drizzle.

**Alternatives.** Prisma: on 2026-12-05 the npm `latest` tag points to `8.0.0-rc.40` [Certeza], a release candidate, and the rule is no pre-releases; its query engine also hides SQL. Drizzle 1.0 is in RC (`1.0.0-rc.6`) [Certeza]; plan a migration once it is stable.

**Consequences.** Pre-1.0 Drizzle can have breaking changes between minors; pin exact versions.
