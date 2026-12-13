# Deploying on Cloudflare (Containers + Neon)

Production runs on Cloudflare: a Worker in front of one container (api + site) and a Cron Trigger
that runs the background jobs every 10 minutes. Postgres is on Neon. Decision: ADR-0036.

## What you need (once)

| Item | Where | Cost |
| --- | --- | --- |
| Domain `wish2friends.com.br` with DNS on Cloudflare | Cloudflare > Add a domain (Free plan), then change the nameservers at Registro.br | domain only |
| Workers Paid plan (Containers need it) | Cloudflare > Workers & Pages > Plans | US$ 5/month |
| Postgres | neon.com, Free plan, project `wish2friends`, region closest to Brazil available | free (1 GB) |
| E-mail sending | Brevo (see [windows-notebook.md](windows-notebook.md), "E-mail sending"; same steps, same DNS records in Cloudflare) | free |
| Docker Desktop running on the PC that deploys | already installed | free |

## First deploy

From `infra/cloudflare/`:

```bash
npm install
npx wrangler login                 # opens the browser; sign in to the Cloudflare account that has the domain
cp .env.example .env               # fill in: Neon pooled URL, three random secrets, Brevo SMTP URL
npm run deploy                     # builds the image with Docker, pushes it, deploys the Worker and the domains
npm run secrets                    # pushes .env as Worker secrets (run again whenever .env changes)
```

Containers read their environment when they start. After changing secrets, the next start picks them
up: wait 30 minutes without traffic, or redeploy.

Then open https://wish2friends.com.br/health (first request after idle takes several seconds),
create an account and check the confirmation e-mail arrives.

## Day to day

| Task | Command (in `infra/cloudflare/`) |
| --- | --- |
| Deploy a new version | `npm run deploy` |
| Live logs (Worker, container start, ticks) | `npm run logs` |
| Containers and images | `npx wrangler containers list` / `npx wrangler containers images list` |

Migrations run automatically when the container starts. Background jobs run in a second container
with `ROLE=tick` every 10 minutes (`apps/api/src/worker/tick.ts`); a failed tick exits non-zero and
shows in the logs.

## Backups

Neon keeps point-in-time history on the Free plan for a limited window. For an offline copy:
`pg_dump "<Neon direct URL>" -Fc -f w2f-YYYYMMDD.dump`.
