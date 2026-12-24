# 0011. Hosting on the maintainer's notebook behind Cloudflare Tunnel

Date: 2026-12-05 · Status: Accepted (chosen by the maintainer)

**Context.** The app has no revenue. Options researched on 2026-12-05:

| Option               | Facts found                                                                                                                                                                                                      | Source                                                                                                                     |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Vercel Hobby (web)   | "only use … for your personal or non-commercial use"; 4 active CPU-hours/month; can pause a team that exceeds limits                                                                                             | vercel.com/terms §4, vercel.com/docs/plans/hobby [Certeza]                                                                 |
| Render Free (api)    | spins down after 15 min idle (~1 min to wake); 750 h/month; no free background workers or cron; free Postgres expires after 30 days                                                                              | render.com/docs/free [Certeza]                                                                                             |
| Neon Free (Postgres) | 1 GB per project; 100 CU-hours/month; suspends after 5 min idle                                                                                                                                                  | neon.com/docs/introduction/free-tier [Certeza]                                                                             |
| Cloudflare Tunnel    | outbound-only connector; Quick Tunnels are free but capped at 200 concurrent requests with no SLA; named tunnels need a Cloudflare account and a domain whose DNS is on Cloudflare (or CNAMEs for partial setup) | developers.cloudflare.com (TryCloudflare, Tunnels FAQ) [Certeza for listed facts]; named tunnels free of charge [Provável] |

The free-cloud mix breaks the periodic price jobs (no free worker, instances sleep) and depends on three providers' terms.

**Decision.** Run the whole stack with Docker Compose (`infra/deploy/compose.yml`) on the maintainer's 16 GB notebook: Postgres, migrate, api, worker and `cloudflared`. No inbound ports are opened; Cloudflare Tunnel carries public traffic. The web app (Phase 1) joins the same compose file.

**Costs.** A domain (≈ R$40/year for `.com.br` [Provável]) and electricity.

**Risks and mitigations.**

- Home power or internet outage takes the app down → acceptable for a free app; a no-break/UPS helps. Status is visible through `/health`.
- Disk failure or theft → nightly `pg_dump` copied off-site to Cloudflare R2 (free tier: 10 GB-month, free egress [Certeza: developers.cloudflare.com/r2/pricing]). To implement before public launch. Replaced by Google Drive in ADR-0045.
- Notebook security → full-disk encryption, automatic OS updates, dedicated user, Docker only; Postgres is not published on any port.
- Growth → the same compose file moves to a ~US$5/month VPS without code changes.

**Alternatives.** Free cloud mix (above); cheap VPS (stable, fixed monthly cost).

## Addendum 2026-12-05: Cloudflare-only hosting evaluated and rejected

The maintainer asked whether the app and database could run on Cloudflare's free plan. Findings
(details and sources in the project analysis `cloudflare-hosting-analysis.md`):
Workers Free allows 10 ms CPU and 128 MB per request [Certeza], which an Argon2id hash alone exceeds [Provável];
Containers are not available on the Free plan [Certeza]; D1 is SQLite (no `pg_trgm`, `unaccent`, pg-boss) [Certeza];
Hyperdrive only connects to an external Postgres [Certeza].
**Decision (maintainer, 2026-12-05):** keep the notebook, and use Cloudflare's free services around it:
DNS, Tunnel, CDN caching of public pages and proxied images, WAF/DDoS protection, and R2 for backups.
Fallback if the notebook becomes a problem: Workers Paid (US$ 5/month) with Containers running the same image.
