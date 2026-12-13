# ADR-0036: Host on Cloudflare Containers with Postgres on Neon

- Status: Accepted
- Date: 2026-12-13
- Supersedes the hosting part of ADR-0011 and ADR-0019 (Windows notebook + Cloudflare Tunnel)

## Context

The maintainer's notebook cannot stay on reliably (worn battery, weak power supply), so it cannot be
the production server. The service must be public for the Play Store closed test, which needs a
working demo account. Constraints: little or no monthly cost, no rewrite of the NestJS api, keep
Postgres (Drizzle migrations, pg-boss).

Options considered (prices checked 2026-12-13):

| Option | Rewrite | Database | Cost |
| --- | --- | --- | --- |
| Cloudflare Workers + D1 | almost all of the api (NestJS does not run on Workers; D1 is SQLite) | D1 | free tier |
| **Cloudflare Containers + Neon** | **none; one extra run mode for jobs** | **Neon Postgres** | **Workers Paid, US$ 5/month** |
| Oracle Cloud Always Free VM | none | self-managed | free, but 2026 reports of halved limits and reclaimed VMs |
| Render free | none | free Postgres expires after 30 days | free, then paid |
| Fly.io | none | separate | no free plan |

## Decision

- One container image (`infra/cloudflare/Dockerfile`) runs the api on `127.0.0.1:3001` and the
  Next.js site on port 3000, so the site still proxies `/v1` and `/api/auth` to the api on localhost
  (ADR-0017). It applies pending migrations at start.
- A Worker (`infra/cloudflare/src/index.ts`) sends every request to that container through a
  Durable Object. The container sleeps after 30 minutes without requests and starts on the next one
  (cold start of several seconds).
- Background jobs: there is no always-on process, so `ROLE=tick` (`apps/api/src/worker/tick.ts`)
  runs every job once and exits. A Cron Trigger starts it every 10 minutes in a second container.
  `ROLE=worker` stays for the self-hosted stack.
- Postgres on Neon (free plan: 1 GB, scales to zero). The api connects with the pooled connection
  string over TLS.
- The Worker sets `x-w2f-client-ip` from `cf-connecting-ip` and overwrites any client value; the
  api reads it through `CLIENT_IP_HEADER`.

## Consequences

- Monthly cost: US$ 5 for Workers Paid; container usage of a small service is expected to fit the
  included allowance [Provável]. Neon and Brevo free plans.
- First request after idle waits for the container (migrations + two Node processes).
- Price alerts go out up to 10 minutes after the outbox event, instead of about 1 minute.
- Deploys need Docker running on the machine that runs `wrangler deploy`.
- Neon free plan storage is 1 GB; watch usage before it fills.
