# 0008. Background jobs with pg-boss on Postgres

Date: 2026-12-05 · Status: Accepted

**Context.** Scheduled price refresh, retries and e-mail need a queue. Redis would be one more service to run and back up.

**Decision.** pg-boss 12.41 (queues, retries, cron schedules stored in Postgres; requires Node ≥ 22.12 [Certeza: npm engines]). Runs in the worker role.

**Alternatives.** Graphile Worker 0.18 (also Postgres-based, very fast, but still 0.x); BullMQ (needs Redis).

**Consequences.** Job throughput is bounded by Postgres, more than enough for this app. pg-boss creates its own `pgboss` schema on start.
