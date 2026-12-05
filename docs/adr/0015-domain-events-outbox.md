# 0015. Domain events through a transactional outbox

Date: 2026-12-05 · Status: Accepted (implemented when the first cross-module event appears, Phase 1-2)

**Context.** Modules must react to each other (`PriceDropped` → notification, `ItemReserved`, `ContributionDeclared`) without a message broker, and without losing events if the process dies after a commit.

**Decision.** Aggregates record domain events; the repository writes them to an `outbox` table in the same transaction as the state change. The worker polls the outbox and publishes to pg-boss queues; handlers are idempotent (event id as dedup key).

**Alternatives.** In-process event emitter (events lost on crash); external broker (another service to host).
