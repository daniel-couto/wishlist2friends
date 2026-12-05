# 0014. PostgreSQL 19 as the only datastore

Date: 2026-12-05 · Status: Accepted

**Decision.** PostgreSQL 19 (`postgres:19-alpine`, the newest major on Docker Hub on 2026-12-05 [Certeza]) holds data, queue (pg-boss) and outbox. Extensions `pg_trgm` and `unaccent` are enabled by the first migration. The api uses a pool of at most 5 connections per process.

**Consequences.** Backups of one database cover everything. If the database ever moves to a managed provider, confirm it offers Postgres 19 and both extensions.
