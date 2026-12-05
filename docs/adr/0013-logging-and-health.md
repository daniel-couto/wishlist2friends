# 0013. Structured logging, correlation ids, health checks

Date: 2026-12-05 · Status: Accepted

**Decision.** pino 10 JSON logs via nestjs-pino. Each request gets a correlation id: the caller's `x-request-id` when it matches `[A-Za-z0-9._-]{8,64}`, otherwise a UUID; it is returned in the `x-request-id` header and in every problem response. Authorization, cookie and admin-token headers are removed from logs. `GET /health` checks the database and answers 503 when it is down. Job metrics (success/failure per store domain) arrive with the price jobs in Phase 2.

**Alternatives.** OpenTelemetry now: valuable later, but a collector is one more service to host.
