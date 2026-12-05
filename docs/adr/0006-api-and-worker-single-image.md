# 0006. api and worker as one image with two roles

Date: 2026-12-05 · Status: Accepted

**Context.** Price refresh, e-mail and outbox dispatch run in the background. A separate `apps/worker` would duplicate configuration, database code and adapters.

**Decision.** One codebase and one Docker image (`apps/api`). `ROLE=api` serves HTTP; `ROLE=worker` runs pg-boss handlers. Production runs two containers from the same image.

**Alternatives.** Separate app (more duplication); running jobs inside the HTTP process (a slow job would hurt request latency, and scaling would be coupled).

**Consequences.** A deploy updates both roles together, which is what we want for shared schema changes.
