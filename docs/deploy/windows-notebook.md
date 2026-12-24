# Deploying on the Windows notebook

Production runs on the maintainer's Windows notebook: Docker inside WSL 2, public traffic through
Cloudflare Tunnel, nothing listening on the home network (ADR-0011, ADR-0019).
Confidence tags: `[Certeza]` checked, `[Provável]` expected to work, to confirm on the machine.

## What you need first

| Item                                           | Cost                    | Status          |
| ---------------------------------------------- | ----------------------- | --------------- |
| A domain with DNS on Cloudflare                | ≈ R$40/year (`.com.br`) | to buy          |
| Cloudflare account (Tunnel, DNS)               | free                    | you have one    |
| E-mail sending (SMTP) for verification e-mails | Resend free tier        | chosen (Resend) |
| UptimeRobot and Healthchecks.io accounts       | free                    | to create       |
| Google OAuth client (optional, § 8)            | free                    | optional        |

Sign-up requires e-mail confirmation, so **the site cannot open to the public without SMTP**.
Provider: **Resend** (chosen 2026-12-06, ADR-0036; replaced Brevo, which asks for the
maintainer's home address). Free plan: 3,000 e-mails/month, 100/day, 3 domains, 30-day data
retention [Certeza: resend.com/pricing, read 2026-12-06]. Set it up once the domain is on
Cloudflare:

1. **Add the domain.** In Resend, **Domains → Add domain**, type `wish2friends.com.br` and choose
   the region **São Paulo (sa-east-1)**. The region cannot be changed later without deleting and
   re-adding the domain (Resend docs, "Choosing a Region"). Then click **Sign in to Cloudflare**:
   Resend writes the records through Domain Connect. Manual alternative (Cloudflare → DNS →
   Records), copying the values from the domain's **Records** tab:

   | Type | Name                | Value (from Resend)                                    | Notes                 |
   | ---- | ------------------- | ------------------------------------------------------ | --------------------- |
   | TXT  | `resend._domainkey` | DKIM public key (`p=...`)                              | DNS only (grey cloud) |
   | MX   | `send`              | as shown, e.g. `feedback-smtp.sa-east-1.amazonses.com` | priority 10           |
   | TXT  | `send`              | as shown, e.g. `v=spf1 include:amazonses.com ~all`     |                       |

   Wait until the domain shows **Verified** (usually ~15 minutes; up to 72 h).

2. **Leave tracking off.** Open and click tracking is **disabled by default** on every domain
   (Resend docs, "Open and Click Tracking"). In the domain's **Configuration** tab, check that
   tracking stays off and never configure a tracking subdomain: click tracking would rewrite the
   one-time links in our e-mails to pass through Resend's redirector, and open tracking adds a
   pixel. The privacy policy says we do not track e-mail.
3. **API key.** **API keys → Create API key**, name `wish2friends-prod`, permission **Sending
   access**, domain `wish2friends.com.br`. Such a key "can only send emails" from that domain
   (Resend API reference, create API key). Copy it now: Resend never shows it again.
4. In `infra/deploy/.env` (step 4):

   ```
   SMTP_URL=smtp://resend:<API key>@smtp.resend.com:587
   MAIL_FROM=Wish2Friends <no-reply@wish2friends.com.br>
   ```

   Values from Resend's "Send with SMTP" page: host `smtp.resend.com`, user `resend`, password =
   the API key; port 587 starts plain and upgrades with STARTTLS (465 would be implicit TLS:
   `smtps://...:465`). API keys start with `re_` and contain only letters, digits and `_`, so the
   URL needs no encoding [Provável; if a key ever has another symbol, URL-encode it].

5. **What Resend keeps (the privacy policy repeats this, ADR-0036).** Resend stores each e-mail,
   content included, and its send log; on the free plan data is kept for 30 days. Turning content
   storage off needs the Pro plan plus a paid add-on ($50/month, Resend knowledge base "How do I
   ensure sensitive data isn't stored on Resend?"), so we live with it: the links inside expire in
   at most 24 hours and work once. Do not raise retention, and do not add contacts, audiences or
   broadcasts.
6. **DNS of the root domain: keep it as it is.** The domain already has a null MX
   (`MX 0 .`), `v=spf1 -all` on the root and DMARC `p=reject`. They coexist with Resend:
   - SPF is checked on the envelope sender, which Resend sets to the `send` subdomain (its default
     Return-Path), and `send` has its own SPF record. The root `-all` keeps saying "nobody sends as
     the bare domain", which stays true. **Do not** add Resend's include to the root record.
   - DMARC passes through DKIM: Resend signs with `resend._domainkey.wish2friends.com.br`, aligned
     with the `From` domain. SPF also aligns in relaxed mode (`send.` is a subdomain). Check that
     the DMARC record has no `adkim=s` or `aspf=s`: strict SPF alignment would fail, leaving DKIM
     alone to carry `p=reject`. [Provável: DMARC rules from RFC 7489; Resend's docs only say a
     verified domain passes SPF and DKIM.]
   - Keep **one** `_dmarc` TXT record. If Resend suggests a DMARC record (`p=none`), do not add a
     second one: two DMARC records make receivers ignore the policy.
   - The null MX on the root means nobody can reply to `no-reply@`, which is the intent. The
     envelope sender lives on `send.`, which has an MX, so bounces reach Resend. A few receivers
     may distrust a `From` domain that accepts no mail [Chute: no data; watch the step 7 test].
     If that happens, receive mail on the root with Cloudflare Email Routing (free) instead of
     the null MX.
7. **Test:** create an account on the site and check that the confirmation e-mail arrives, not in
   spam. In Gmail, **Show original** must say `SPF: PASS`, `DKIM: PASS` and `DMARC: PASS`.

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

Feedback from users lands at `/admin/feedback` on your domain (ADR-0037). The page asks for the
`ADMIN_TOKEN` from `infra/deploy/.env`; it stays only in that browser tab. Use it on your own
computer only.

## 5. Alerts when the site is down

- **UptimeRobot** (free): new HTTP(s) monitor on `https://wish2friends.com.br/health`, every 5 minutes, alert to your e-mail. That one request passes through the tunnel, the web service, the api and Postgres, and it answers 503 when the database is down.
- **Healthchecks.io** (free): create a check with period 5 minutes and grace 10 minutes; paste its ping URL in `HEALTHCHECK_PING_URL` and restart the stack. It alerts when the worker, its job queue or Postgres stops.
- **Healthchecks.io, second check for backups** (optional, same free account): period 1 day, grace 2 hours. Its ping URL goes in the backup cron line below (`W2F_BACKUP_PING_URL`), so you hear about a night without a backup.

Both run outside your house, so a power or internet failure still sends the e-mail.

## 6. Backups to Google Drive

A copy of the database goes to your Google Drive every night, encrypted on the notebook before upload
(rclone `crypt`, ADR-0045). Google stores files it cannot read. Each copy is about 1.5 MB today.

1. **Google Cloud Console**, same project as the sign-in (§ 8):
   - **APIs & Services → Library → Google Drive API → Enable**;
   - **Google Auth Platform → Clients → Create client**, type **Desktop app**, name
     `Wish2Friends backup`. Keep the client ID and secret at hand. rclone needs a client of your own:
     its shared one is being retired. The project must be **In production** (§ 8 step 7), or Google
     cancels the authorization after a week.
2. **On the notebook**, in Ubuntu (`sudo apt install rclone` if it is missing):

   ```bash
   ~/wish2friends/infra/deploy/setup-backup.sh
   ```

   It asks for the client ID and secret, opens Google's page (use a browser **on the notebook** and
   pick the account whose Drive will hold the copies), shows the encryption password once, makes the
   first copy, downloads it back to check that it opens, and schedules it for 03:15 every day. The
   access covers only the files rclone creates, not the rest of the Drive.

3. **Save the encryption password in your password manager** when the script asks. Without it no copy
   can be restored. A broken notebook takes the only other copy of it
   (`~/.config/rclone/rclone.conf`) along.
4. Optional: put `W2F_BACKUP_PING_URL=<backup check ping URL>` before the command in `crontab -e`, to
   hear about a night without a backup.
5. In `crontab -e`, also add:

   ```cron
   30 4 * * 1 cd $HOME/wish2friends && docker compose -f infra/deploy/compose.yml --env-file infra/deploy/.env up -d --force-recreate --no-deps api worker web >> $HOME/w2f-recreate.log 2>&1
   ```

   It recreates the app containers every Monday at 04:30 (a few seconds offline). That drops their
   request logs, so they never outlive the 7 days the privacy policy promises.

Copies older than 30 days are deleted for good, skipping Drive's trash, so an account erased on request
is gone from backups within 30 days. Do not move or copy them elsewhere in the Drive.

Restore (test it once):

```bash
rclone lsf drive-crypt:
rclone copy drive-crypt:<file>.dump /tmp/
docker compose -f infra/deploy/compose.yml --env-file infra/deploy/.env exec -T postgres \
  pg_restore -U w2f -d w2f --clean --if-exists < /tmp/<file>.dump
rm /tmp/<file>.dump
```

On a new machine, create both remotes again with `rclone config`: `w2f-drive` (Drive, the **same**
client ID, scope `drive.file`; another client cannot see the files) and `drive-crypt` (crypt over
`w2f-drive:w2f-backups`, with the saved password and no second password).

## 7. Reading logs and spotting trouble

See [docs/operations/observability.md](../operations/observability.md): what is logged, the
commands to filter it, and what each alert means.

## 8. Google sign-in (optional)

The code is ready (ADR-0039); it stays hidden until `GOOGLE_SIGN_IN=on`. Creating the Google
credentials is yours to do: nobody else should hold the client secret. Steps as of 2026-12
(Google Cloud Console, "Google Auth Platform"; Google renames menus now and then):

1. **Pick the Google account that will own the project.** Its address can be shown to users on
   Google's consent screen as the support e-mail. To keep your personal Gmail out of it, create a
   Google account with your own address (`contato@wish2friends.com.br` works: "Create account" →
   "Use your existing e-mail"; the confirmation code arrives through Cloudflare Email Routing).
2. **Create a project** at <https://console.cloud.google.com> → project picker → **New project**,
   name `Wish2Friends`.
3. **Google Auth Platform → Get started.** App name `Wish2Friends`, user support e-mail (the
   account above), audience **External**, developer contact e-mail, accept the policy.
4. **Branding.** Home page `https://wish2friends.com.br`, privacy policy
   `https://wish2friends.com.br/privacidade`, terms `https://wish2friends.com.br/termos`,
   authorized domain `wish2friends.com.br`. Leave the logo empty for now: a logo requires brand
   verification (step 9).
5. **Data access.** Add nothing. The app asks only for `openid`, `email` and `profile`, the basic
   scopes, which need no data-access review.
6. **Clients → Create client.** Type **Web application**, name `Wish2Friends web`.
   - Authorized JavaScript origins: `https://wish2friends.com.br`
   - Authorized redirect URIs: `https://wish2friends.com.br/api/auth/callback/google`
     (exactly this; a missing or extra `/` gives `redirect_uri_mismatch`).

   **Copy the client ID and the client secret before closing the dialog**, straight into your
   password manager: since mid-2025 Google never shows the secret again (you would have to add a
   new secret). Do not paste them in chats or tickets.

7. **Audience → Publish app** (status "In production"). In "Testing" only listed test users can
   sign in. Google deletes OAuth clients unused for 6 months (restorable for 30 days), so a long
   pause before launch can cost you the client.
8. **Turn it on in the notebook.** In `infra/deploy/.env` (WSL):

   ```bash
   GOOGLE_CLIENT_ID=<client id>.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=<client secret>
   GOOGLE_SIGN_IN=on
   ```

   Then `git pull` and run the `up -d --build` command from step 4. The API refuses to start if
   only one of the two Google values is set.

   Test in a private window: `/entrar` → **Continuar com o Google** → pick an account → you land on
   `/listas`. With an e-mail that already has a confirmed account, you enter that same account
   and the owner receives a "Google conectado" e-mail.

9. **Brand verification (optional, later).** Without it Google's screen shows the domain instead of
   the app name and logo. To verify: prove you own `wish2friends.com.br` in Google Search Console
   (DNS TXT record, added in Cloudflare DNS), add the logo in Branding, and submit in
   **Verification Center**. Automated review takes minutes; manual review 2 to 3 business days.

10. **The Android app (optional, after step 8; ADR-0043).** The app uses the web client from step 6,
    but Google also needs to know the app itself: **Clients → Create client**, type **Android**,
    package name `br.com.wish2friends`, and the SHA-1 of the certificate that signs it. For the app
    installed from Google Play, that is Play Console → **App integrity** → app signing key
    certificate, which exists only after the first upload. An app installed by hand is signed with
    another key and needs its own Android client (one per SHA-1; the debug build's package is
    `br.com.wish2friends.debug`). There is nothing to copy to the server from these clients.

    Then set `GOOGLE_ANDROID_SIGN_IN=on` in `infra/deploy/.env` and run `up -d`. The button appears
    the next time the sign-in screen opens; no new app version is needed. If the account chooser
    closes by itself or the app says it could not sign in, check the package name and the SHA-1 first.

**Turning it off:** set `GOOGLE_SIGN_IN=off` (hides the button on the website),
`GOOGLE_ANDROID_SIGN_IN=off` (hides it in the app and refuses its requests), or both flags off and both
Google values empty (the API stops accepting Google), then run `up -d`. People who joined through
Google keep their accounts and can create a password with "Esqueci minha senha".
