#!/usr/bin/env bash
# Nightly off-site backup (ADR-0011, ADR-0019): pg_dump -> Cloudflare R2 via rclone.
# Prerequisite: an rclone "crypt" remote named "r2-crypt" over the "r2" bucket remote, so dumps are
# encrypted on this machine before upload (docs/deploy/windows-notebook.md, ADR-0030).
# Schedule inside WSL with cron:  15 3 * * *  /path/to/repo/infra/deploy/backup.sh
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
BUCKET="${W2F_BACKUP_BUCKET:-r2-crypt:}"
KEEP_DAYS="${W2F_BACKUP_KEEP_DAYS:-30}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="$(mktemp -d)/w2f-${STAMP}.dump"

cd "$REPO_DIR"
# Custom format is compressed and restorable with pg_restore.
docker compose -f infra/deploy/compose.yml --env-file infra/deploy/.env \
  exec -T postgres pg_dump -U w2f -d w2f -Fc > "$FILE"

rclone copyto "$FILE" "${BUCKET}/$(basename "$FILE")"
# Erasure requests (LGPD) disappear from backups after KEEP_DAYS.
rclone delete --min-age "${KEEP_DAYS}d" "$BUCKET"
rm -f "$FILE"
echo "backup ok: $(basename "$FILE")"
# Optional second Healthchecks.io check: alerts you when a nightly backup did not finish.
if [ -n "${W2F_BACKUP_PING_URL:-}" ]; then
  curl -fsS -m 10 --retry 3 "$W2F_BACKUP_PING_URL" > /dev/null
fi
