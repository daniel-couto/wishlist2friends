#!/usr/bin/env bash
# Nightly off-site backup (ADR-0011, ADR-0045): pg_dump -> Google Drive via rclone.
# Prerequisite: an rclone "crypt" remote named "drive-crypt", so dumps are encrypted on this machine
# before upload. infra/deploy/setup-backup.sh creates it and schedules this script.
set -euo pipefail
# rclone may live in ~/.local/bin, which cron does not search.
PATH="$HOME/.local/bin:$PATH"

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
REMOTE="${W2F_BACKUP_REMOTE:-drive-crypt:}"
KEEP_DAYS="${W2F_BACKUP_KEEP_DAYS:-30}"
NAME="w2f-$(date -u +%Y%m%dT%H%M%SZ).dump"

# The plain dump holds personal data: it leaves the disk even when a later step fails.
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

cd "$REPO_DIR"
# Custom format is compressed and restorable with pg_restore.
docker compose -f infra/deploy/compose.yml --env-file infra/deploy/.env \
  exec -T postgres pg_dump -U w2f -d w2f -Fc > "$WORK/$NAME"

rclone copyto "$WORK/$NAME" "${REMOTE}${NAME}"
# Erasure requests (LGPD) disappear from backups after KEEP_DAYS. Google Drive would otherwise keep
# deleted files in its trash for 30 days more.
rclone delete --drive-use-trash=false --min-age "${KEEP_DAYS}d" --include 'w2f-*.dump' "$REMOTE"
echo "backup ok: $NAME"
# Optional second Healthchecks.io check: alerts you when a nightly backup did not finish.
if [ -n "${W2F_BACKUP_PING_URL:-}" ]; then
  curl -fsS -m 10 --retry 3 "$W2F_BACKUP_PING_URL" > /dev/null
fi
