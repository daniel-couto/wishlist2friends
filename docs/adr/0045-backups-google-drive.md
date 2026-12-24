# ADR-0045: Nightly backups go to Google Drive

- Status: Accepted (privacy-policy text pending lawyer review)
- Date: 2026-12-23

## Context

ADR-0011 planned nightly copies to Cloudflare R2, but they were never set up: production had only two
manual dumps, on the same disk as the database. R2 has a free tier, but enabling it asks for a payment
card and usage above the tier is billed [Provável: Cloudflare community reports]. The project spends
nothing without asking Dan first, and Dan already pays for Google storage. Dan chose Google Drive on
2026-12-23.

## Decision

- `backup.sh` keeps its design (`pg_dump` → rclone `crypt` → off-site, 30 days) and only the
  destination changes, to the `drive-crypt` remote over a dedicated Drive folder.
- The Google authorization uses our own OAuth client (rclone's shared one is being retired) with the
  `drive.file` scope, so rclone reaches only the files it creates.
- Old copies are deleted **permanently**. Drive's default is its trash, which keeps files 30 days more
  and would break the policy's 30-day promise.
- `setup-backup.sh` does the one-time setup, restores the first copy to prove that it opens, and
  schedules the job. Dan runs it, so the client secret and the password stay between him and the
  notebook.
- The plain dump is removed from the notebook's disk even when the upload fails; before, a failure left
  it in `/tmp`.
- The privacy policy, the data map and the guide name Google Drive instead of Cloudflare.

## Consequences

- A personal Drive has no data processing agreement, unlike Cloudflare's. Encryption means Google holds
  data it cannot read, which we accept at this scale; the lawyer review should confirm it.
- Revoking the app in the Google account, or deleting the OAuth client, stops the backups. The optional
  Healthchecks.io ping is what makes that visible.
- Losing the encryption password makes every copy unreadable, as before (ADR-0030).
- Changing the OAuth client hides the copies already made from rclone.

Sources: rclone.org/drive; developers.google.com "Choose Google Drive API scopes" (read 2026-12-23).
