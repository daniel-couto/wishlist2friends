# 0015. Domain events through a transactional outbox

Date: 2026-12-05 · Status: Accepted; implemented in Phase 2 (`shared/outbox`, first event `catalog.price_dropped`)

**Context.** Modules must react to each other (`PriceDropped` → notification, `ItemReserved`, `ContributionDeclared`) without a message broker, and without losing events if the process dies after a commit.

**Decision.** Aggregates record domain events; the repository writes them to an `outbox` table in the same transaction as the state change. The worker polls the outbox and publishes to pg-boss queues; handlers are idempotent (event id as dedup key).

**Alternatives.** In-process event emitter (events lost on crash); external broker (another service to host).

**Implementation notes (Phase 2).** The relay runs every minute in the worker, locks a batch with `FOR UPDATE SKIP LOCKED`, sends each event to a pg-boss queue named after the event type (`singletonKey` = event id) and marks the rows; published rows are deleted after 7 days. Delivery is at-least-once, so handlers must be idempotent (price alerts remember the last alerted price).
