# ADR-0037: In-app feedback and the maintainer's inbox

- Status: Accepted
- Date: 2026-12-14

## Context

Dan runs the app alone and expects to rely heavily on what early users report: bugs, ideas and
what works. Until now the only channel was the contact e-mail in the privacy policy, which nobody
uses to say "the reserve button vanished on my phone". The feedback has to be easy to send from
anywhere, easy to triage for one person, and must not undo the data minimization of ADR-0034.

## Decision

- **Anyone can send, signed in or not.** `POST /v1/feedback` uses `OptionalAuthGuard`. People who
  cannot sign in are exactly the ones with the most urgent bugs. Fields: kind (`bug`, `idea`,
  `praise`, `other`), message (5 to 2000 characters), page, platform (`web`, `android`), app
  version and `allowContact`.
- **Minimal data.** No IP, user agent or e-mail copy is stored. The page keeps only its first path
  segment (`/l/<share token>` becomes `/l`), so the inbox never holds a link that opens a private
  list. The sender's e-mail is read at triage time, through the account, only when they ticked
  "you may reply" (`allowContact`); anonymous senders cannot tick it and are never asked for an
  address.
- **Abuse limits.** 20 a day per account, 5 a day per IP without an account (in-memory, the IP is
  never written down). Cloudflare stays the outer layer.
- **Inbox for one person.** `GET /v1/admin/feedback` (filters `status`, `kind`; newest 500; counts
  per status) and `PATCH /v1/admin/feedback/{id}` (status and an internal note) use the existing
  `ADMIN_TOKEN`. The web page `/admin/feedback` asks for the token, keeps it in `sessionStorage`
  (gone with the tab, never in a URL) and offers status buttons, a note and a `mailto:` reply link
  when contact is allowed. Statuses: `new`, `read`, `planned`, `done`, `dismissed`.
- **Retention.** The daily purge deletes `done`/`dismissed` items 180 days after the last change and
  any item after 2 years. Deleting the account sets `user_id` to null: the text stays, without the
  link or the e-mail. Feedback is part of the LGPD export (`feedbackSent`).
- **Entry points.** Footer link on every page (bold, first), the account page, the error page, and
  the Android account tab, which opens the website form with `plataforma=android` and the app
  version. A native Android screen was left for later: the web form already covers the need, and
  Android only builds in CI.

## Consequences

- A second maintainer would need the same `ADMIN_TOKEN`; real roles come when there is more than
  one person (as for moderation, ADR-0023).
- No notification on new feedback yet: Dan checks `/admin/feedback`. A daily e-mail digest with
  counts only (no text, per the e-mail rule in ADR-0036) is the natural next step if needed.
- Feedback from the Android app arrives without the account link unless the person is also signed
  in on the website in that browser.
