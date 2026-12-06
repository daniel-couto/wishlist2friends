# ADR-0035: Safety briefing before pools, and Pix keys for confirmed friends only

- Status: Accepted (texts pending lawyer review)
- Date: 2026-12-06

## Context

Pools ("vaquinhas") show the owner's Pix key, and people pay outside the app. The common Pix scams
in Brazil impersonate a known person (fake profile, "new number") and push the victim to pay fast.
Until now anyone holding a list's share link, even signed out, saw the key, so a leaked link was
enough to start a scam. Dan asked for a mandatory safety step that also documents informed use.
A mandatory external course (Udemy) was considered and set aside: it blocks sign-up for a gift app,
and the app has no reliable way to verify course completion without sharing user data.

## Decision

- **Short briefing at the moment of risk, not at sign-up.** Two versions in `@w2f/domain`
  (`safety-briefing.ts`): `owner`, before creating a pool, and `contributor`, before the Pix key
  shows. Each has 4 short screens and one check question; the last screen shows what the person
  declares ("acknowledgement"). Topics: the app never moves money or asks for codes; confirm the
  friend through a channel you already used; check the recipient name the bank shows before paying;
  distrust urgency, key swaps and requests by message; report the list and ask the bank for MED.
- **One text, versioned.** Web renders it from the domain package; the API serves it at
  `GET /v1/safety-briefings/{role}` for Android. Any text change must bump
  `SAFETY_BRIEFING_VERSION`, so everyone sees it again.
- **Acceptance on record.** `POST /v1/safety-briefings/{role}/acceptance` needs the current version
  and the right answer (`409 briefing_outdated`, `422 wrong_answer` otherwise) and stores
  `(user, role, version, accepted_at)` in `safety_briefing_acceptances`. A repeat keeps the first
  date. It is part of the LGPD export and is deleted with the account.
- **Enforced by the API, not only the UI.** Creating a pool without the owner briefing answers
  `403 safety_briefing_required`. Declaring a contribution without the contributor briefing does
  the same.
- **Pix only for confirmed friends.** Pools stay visible through the share link (progress only),
  but `PoolView.payment` is null with `paymentLock`: `sign_in` (signed out), `friends_only` (signed
  in, not a friend of the owner), or `safety_briefing`. Declaring through the link as a non-friend
  answers `403 friends_only`. The friend route already proves the friendship.
- A public page `/seguranca` shows both texts, linked from the footer and the dialog.

## Consequences

- Link-only visitors can no longer pay a pool: they must ask the owner for a friend invite. This is
  the point, and the UI says so.
- Every existing user sees the briefing once (no acceptances exist yet; nothing is in production).
- The acceptance record is evidence of informed use, not a liability shield; the wording of the
  briefing and of the terms needs the lawyer review already pending (ADR-0024, ADR-0029).
- Deleting the account deletes the record. Keeping it after deletion for legal defense (LGPD art.
  16 and 7, VI) would need a retention rule in the privacy policy; not done, decision for Dan and
  the lawyer.
- Android has no "report list" button yet; the contributor text points to the site for that.
