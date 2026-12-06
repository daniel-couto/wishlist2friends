# Deploying on the Windows notebook

Production runs on the maintainer's Windows notebook: Docker inside WSL 2, public traffic through
Cloudflare Tunnel, nothing listening on the home network (ADR-0011, ADR-0019).
Confidence tags: `[Certeza]` checked, `[Provável]` expected to work, to confirm on the machine.

## What you need first

| Item                                           | Cost                    | Status         |
| ---------------------------------------------- | ----------------------- | -------------- |
| A domain with DNS on Cloudflare                | ≈ R$40/year (`.com.br`) | to buy         |
| Cloudflare account (Tunnel, DNS, R2)           | free                    | you have one   |
| E-mail sending (SMTP) for verification e-mails | Brevo free tier         | chosen (Brevo) |
| UptimeRobot and Healthchecks.io accounts       | free                    | to create      |
| Google OAuth client (optional)                 | free                    | optional       |

Sign-up requires e-mail confirmation, so **the site cannot open to the public without SMTP**.
Provider: **Brevo** (chosen 2026-12-05; free tier about 300 e-mails/day [Provável, check
brevo.com/pricing]). Set it up once the domain exists:

1. Create a Brevo account and, under **Senders, domains & dedicated IPs → Domains**, add your
   domain. Brevo shows the DNS records (DKIM, DMARC, a verification code); add them in Cloudflare
   DNS and wait for Brevo to mark the domain as authenticated.
2. Add the sender `no-reply@wish2friends.com.br` under **Senders**.
3. Under **SMTP & API → SMTP**, generate an **SMTP key** (not an API key). Brevo shows a login
   such as `1234abc@smtp-brevo.com`.
4. In `infra/deploy/.env` (step 4):

   ```
   SMTP_URL=smtp://<login with @ written as %40>:<smtp key>@smtp-relay.brevo.com:587
   MAIL_FROM=Wish2Friends <no-reply@wish2friends.com.br>
   ```

   Port 587 starts plain and upgrades with STARTTLS (Brevo's Node example uses
   `smtp-relay.brevo.com:587`, `secure: false`). The `@` inside the login must be URL-encoded, or
   the URL breaks.

5. **Privacy settings (required before launch; the privacy policy promises them, ADR-0034).**
   Under **Settings → Transactional emails → Retention rules**: choose **Never store previews**
   (the e-mail text holds one-time links) and limit transactional logs to **1 month**, the
   shortest Brevo allows (Brevo help article 4415743225746, read 2026-12-06). If an option has
   moved, search Brevo's help for "retention period of transactional logs".
6. Test: create an account on the site and check that the confirmation e-mail arrives (and is not
   in spam).

## 1. WSL 2 and Docker (once)

In PowerShell as administrator:

```powershell
wsl --install -d Ubuntu
```

Restart, open "Ubuntu", create the Linux user. Then, inside Ubuntu:

```bash
# Docker Engine from Docker's apt repository: https://docs.docker.com/engine/install/ubuntu/
# After installing:
sudo usermod -aG docker "$USER"
# Let systemd start Docker with the distro:
printf '[boot]\nsystemd=true\n' | sudo tee /etc/wsl.conf
```

Close Ubuntu and run `wsl --shutdown` in PowerShell, then open Ubuntu again and check `docker run --rm hello-world`.

Keep the repository **inside** the Linux filesystem (for example `~/wish2friends`), not under `/mnt/c` or `/mnt/d`:

```bash
git clone https://github.com/daniel-couto/wishlist2friends.git ~/wish2friends
```

## 2. Keep it running without you

1. **Power** (Settings > System > Power): when plugged in, screen off is fine, but **sleep: never**. Control Panel > Power Options > "Choose what closing the lid does" > plugged in: **Do nothing**.
2. **Start WSL at boot.** Task Scheduler > Create Task:
   - General: your user, "Run whether user is logged on or not".
   - Trigger: "At startup", delay 1 minute.
   - Action: program `C:\Windows\System32\wsl.exe`, arguments `-d Ubuntu -- sleep infinity`.
   - Settings: uncheck "Stop the task if it runs longer than…".

   The open `sleep` keeps the distro (and Docker under systemd) alive after you log off [Provável].

3. **Windows Update**: set active hours and let it restart outside them. After any restart, the task above starts WSL, Docker starts the containers (`restart: unless-stopped`) and the site comes back alone.
4. **Disk encryption**: turn on BitLocker or Device Encryption if available.

## 3. Cloudflare Tunnel

Cloudflare Zero Trust > Networks > Tunnels > Create a tunnel (cloudflared). Copy the token.
Public hostname: your domain (for example `wish2friends.com.br`) → service `http://web:3000`.
Do **not** route anything to `api`: the web service proxies `/v1` and `/api/auth` to it.

## 4. Configure and start

```bash
cd ~/wish2friends
cp infra/deploy/.env.example infra/deploy/.env
nano infra/deploy/.env            # fill in; random secrets: openssl rand -hex 32
docker compose -f infra/deploy/compose.yml --env-file infra/deploy/.env up -d --build
docker compose -f infra/deploy/compose.yml ps
```

Updating to a new version:

```bash
git pull
docker compose -f infra/deploy/compose.yml --env-file infra/deploy/.env up -d --build
```

The `migrate` service applies database migrations before `api` and `worker` start.

After the first start, open `/privacidade`, `/termos` and `/excluir-conta` on your domain and check
that your name and contact e-mail appear (`LEGAL_OPERATOR_NAME`, `CONTACT_EMAIL`). If you see
"não configurado", fill them in and run the `up -d` command again.

## 5. Alerts when the site is down

- **UptimeRobot** (free): new HTTP(s) monitor on `https://wish2friends.com.br/health`, every 5 minutes, alert to your e-mail. That one request passes through the tunnel, the web service, the api and Postgres, and it answers 503 when the database is down.
- **Healthchecks.io** (free): create a check with period 5 minutes and grace 10 minutes; paste its ping URL in `HEALTHCHECK_PING_URL` and restart the stack. It alerts when the worker, its job queue or Postgres stops.
- **Healthchecks.io, second check for backups** (optional, same free account): period 1 day, grace 2 hours. Its ping URL goes in the backup cron line below (`W2F_BACKUP_PING_URL`), so you hear about a night without a backup.

Both run outside your house, so a power or internet failure still sends the e-mail.

## 6. Backups to Cloudflare R2

Dumps are encrypted on the notebook before upload (rclone `crypt`), so Cloudflare only stores
ciphertext.

1. Cloudflare > R2 > create bucket `w2f-backups`; create an R2 API token with read/write on it.
2. Inside Ubuntu: `sudo apt install rclone`, then `rclone config`:
   - new remote `r2`, type S3, provider Cloudflare, with the token's key, secret and endpoint;
   - new remote `r2-crypt`, type `crypt`, remote `r2:w2f-backups`, filename encryption `standard`,
     and let rclone generate both passwords.
3. **Save both crypt passwords in your password manager now.** Without them no backup can be
   restored. They are stored in `~/.config/rclone/rclone.conf`, which a broken notebook takes with it.
4. Test: `infra/deploy/backup.sh`, then `rclone ls r2-crypt:` (readable names) and
   `rclone ls r2:w2f-backups` (scrambled names).
5. Schedule: `crontab -e` and add these two lines:

   ```cron
   15 3 * * * W2F_BACKUP_PING_URL=<backup check ping URL> $HOME/wish2friends/infra/deploy/backup.sh >> $HOME/w2f-backup.log 2>&1
   30 4 * * 1 cd $HOME/wish2friends && docker compose -f infra/deploy/compose.yml --env-file infra/deploy/.env up -d --force-recreate --no-deps api worker web >> $HOME/w2f-recreate.log 2>&1
   ```

   The second line recreates the app containers every Monday at 04:30 (a few seconds offline).
   That drops their request logs, which hold IP addresses, so they never outlive the 30 days the
   privacy policy promises.

Backups older than 30 days are deleted, so an account erased on request is gone from backups within 30 days.

Restore (test it once):

```bash
rclone copy r2-crypt:<file>.dump /tmp/
docker compose -f infra/deploy/compose.yml --env-file infra/deploy/.env exec -T postgres \
  pg_restore -U w2f -d w2f --clean --if-exists < /tmp/<file>.dump
```

## 7. Reading logs and spotting trouble

See [docs/operations/observability.md](../operations/observability.md): what is logged, the
commands to filter it, and what each alert means.
