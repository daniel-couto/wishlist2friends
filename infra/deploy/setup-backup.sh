#!/usr/bin/env bash
# Sets up the nightly encrypted backup to Google Drive, once (docs/deploy/windows-notebook.md § 6).
# Run it yourself, in the Ubuntu window of the server: it asks for the Google client secret and shows
# the encryption password, and neither should pass through anyone else's screen or chat.
# Running it again is safe: it keeps what exists, then tests and schedules.
set -euo pipefail
# rclone may live in ~/.local/bin, which cron does not search.
PATH="$HOME/.local/bin:$PATH"

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
SCHEDULE="${W2F_BACKUP_SCHEDULE:-15 3 * * *}"

command -v rclone > /dev/null || {
  echo 'Falta o rclone. Rode: sudo apt install rclone'
  exit 1
}

has_remote() { rclone listremotes | grep -qx "$1:"; }

if ! has_remote w2f-drive; then
  echo 'Cole os dados do cliente "App para computador" criado no Google Cloud.'
  read -rp 'ID do cliente: ' client_id
  read -rsp 'Chave secreta (nao aparece ao colar): ' client_secret
  echo
  echo 'O Google vai pedir autorizacao. Se o navegador nao abrir, copie o endereco que aparecer abaixo.'
  # drive.file: rclone sees only the files it creates, not the rest of the Drive.
  rclone config create w2f-drive drive scope=drive.file \
    client_id="$client_id" client_secret="$client_secret" > /dev/null
  unset client_secret
fi
rclone lsd w2f-drive: > /dev/null || {
  echo 'O Google nao autorizou o acesso. Rode "rclone config delete w2f-drive" e comece de novo.'
  exit 1
}

if ! has_remote drive-crypt; then
  password="$(openssl rand -hex 24)"
  echo
  echo 'SENHA DO BACKUP. Guarde AGORA no seu gerenciador de senhas:'
  echo
  echo "    $password"
  echo
  echo 'Sem ela, nenhuma copia pode ser aberta se o notebook quebrar.'
  read -rp 'Depois de guardar, cole a senha aqui para conferir: ' typed
  if [ "$typed" != "$password" ]; then
    echo 'Nao confere. Nada foi gravado: rode de novo para receber outra senha.'
    exit 1
  fi
  rclone config create drive-crypt crypt remote=w2f-drive:w2f-backups \
    password="$(printf '%s' "$password" | rclone obscure -)" --no-obscure > /dev/null
  unset password typed
  clear 2> /dev/null || true
fi

echo 'Fazendo a primeira copia...'
"$REPO_DIR/infra/deploy/backup.sh"

echo 'Baixando a copia de volta para conferir se ela abre...'
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
latest="$(rclone lsf --include 'w2f-*.dump' drive-crypt: | sort | tail -1)"
rclone copyto "drive-crypt:$latest" "$WORK/check.dump"
cd "$REPO_DIR"
tables="$(docker compose -f infra/deploy/compose.yml --env-file infra/deploy/.env \
  exec -T postgres pg_restore --list < "$WORK/check.dump" | grep -c 'TABLE DATA')"
echo "Copia conferida: $tables tabelas."

line="$SCHEDULE $REPO_DIR/infra/deploy/backup.sh >> $HOME/w2f-backup.log 2>&1"
if crontab -l 2> /dev/null | grep -qF 'infra/deploy/backup.sh'; then
  echo 'O agendamento diario ja existia; nao mexi nele.'
else
  { crontab -l 2> /dev/null || true; echo "$line"; } | crontab -
  echo 'Copia diaria agendada para 03:15.'
fi
echo 'Pronto.'
