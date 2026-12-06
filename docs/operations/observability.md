# Observability: what is logged, what alerts, where to look

One person runs this service on a home notebook, so observability is deliberately small: structured
logs, three external alerts and the Cloudflare dashboard. No metrics server, no tracing backend
(ADR-0030).

## Alerts (set up once, deploy guide section 5)

| Alert                    | Fires when                                                            | First look                                                 |
| ------------------------ | --------------------------------------------------------------------- | ---------------------------------------------------------- |
| UptimeRobot on `/health` | tunnel, web, api or Postgres is down (one request crosses all four)   | `docker compose ps`, then the logs of the service not `Up` |
| Healthchecks.io, worker  | the worker stopped pinging for 10 minutes (worker, queue or Postgres) | `logs worker`                                              |
| Healthchecks.io, backup  | no successful backup in the last day                                  | `tail ~/w2f-backup.log`; `rclone lsl r2-crypt:`            |

## Logs

`api` and `worker` write one JSON object per line (pino). Useful fields: `level` (30 info, 40 warn,
50 error), `time`, `role` (`api` or `worker`), `req.id` (the same value the browser receives in the
`x-request-id` response header), `req.method`, `req.url`, `res.statusCode`, `responseTime` (ms),
`err` (stack on errors).

Never in the logs: passwords, cookies (request and `set-cookie`), authorization headers, the admin
token, share-link and invite tokens in paths, one-time tokens or OAuth codes in query strings, and,
for data minimization (ADR-0034), IP addresses, user agents and every other request header
(`apps/api/src/shared/logging/`, with tests). To trace an attacker's IP, use Cloudflare's
Security > Events.

The worker also logs one line a day from `privacy.purge-expired` with how many expired rows it
deleted (`deleted.sessions`, `deleted.unverifiedAccounts`, …).

Retention: Docker keeps at most 3 × 10 MB per container, and the weekly cron job recreates the app
containers, so request logs live at most 7 days (the privacy policy promises the same).

Commands, from the repository root inside WSL (`dc` is just shorthand):

```bash
alias dc='docker compose -f infra/deploy/compose.yml --env-file infra/deploy/.env'
dc ps                                                  # is everything Up / healthy?
dc logs --since 1h api | grep '^{' | jq -c 'select(.level >= 50)'          # errors in the last hour
dc logs --since 1h api | grep '^{' | jq -c 'select(.res.statusCode >= 500)' # failed requests
dc logs api | grep '^{' | jq -c 'select(.req.id == "<x-request-id>")'      # one request, end to end
dc logs --since 24h api | grep '^{' | jq -s 'map(select(.responseTime)) | sort_by(.responseTime) | .[-5:] | map({url: .req.url, ms: .responseTime})'  # slowest
dc logs -f worker                                      # price refresh and e-mail jobs, live
```

`jq` comes from `sudo apt install jq`.

## Cloudflare dashboard (free)

- Analytics & Logs: requests, bandwidth, error rates seen at the edge, top countries.
- Security > Events: what the WAF and bot rules blocked. A spike here before an outage usually means
  abuse; turn on "Under Attack" mode while it lasts.

## Capacity

```bash
docker system df                      # images, containers, volumes
dc exec postgres psql -U w2f -d w2f -c "select pg_size_pretty(pg_database_size('w2f'));"
free -h; df -h /                      # inside WSL
```
