# 0019. Running the production stack on Windows (WSL 2 + Docker)

Date: 2026-12-05 · Status: Accepted

**Context.** The notebook chosen in ADR-0011 runs Windows; installing Linux failed (UEFI) and is not an option.

**Decision.** Docker Engine inside WSL 2 (Ubuntu) runs the same `infra/deploy/compose.yml`. Windows is only the host:

- WSL 2 starts at logon of a dedicated account through Task Scheduler (`wsl.exe -d Ubuntu -u root service docker start` or systemd in WSL), and Compose services use `restart: unless-stopped`.
- Power: never sleep or hibernate on AC; lid close does nothing; Windows Update active hours plus a weekly restart window; the stack comes back by itself after a reboot.
- Postgres data lives in a Docker volume inside the WSL 2 filesystem (not on `C:` through `/mnt/c`, which is slow and unsafe for databases).
- Monitoring from outside the house: UptimeRobot (free) checks the public `/health` every 5 minutes; Healthchecks.io (free) expects the worker's ping every 5 minutes. Both alert by e-mail.
- Backups: nightly `pg_dump` to Cloudflare R2 (Google Drive since ADR-0045).

Step-by-step instructions: `docs/deploy/windows-notebook.md`.

**Alternatives.** Docker Desktop (licence terms for personal use are fine, but heavier and needs a logged-in session [Provável]); native Windows services (no parity with CI images).
