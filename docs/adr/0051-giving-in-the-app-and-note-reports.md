# ADR-0051: "Presentear" in the Android app, and reports of notes

- Status: Accepted (texts pending lawyer review)
- Date: 2026-12-24

## Context

The website has five features about giving without an occasion (ADR-0046 to ADR-0050). Dan asked for them in
the app too. The app is about to go to Google Play, whose rules on user-generated content (Help answer 9876937) ask for a way to report content inside the app. A note between friends is such content, and it had
no report button anywhere.

## Decision

- **A new tab, "Presentear"**, in a new module `feature/giving`: the wish of the week, price drops, treats
  within a budget and the two e-mail notices. "Minhas reservas" opens from it, with the notes. Received notes
  show in "Minhas listas", as on the website. Same texts and rules as the website.
- **Ideas and prices are never saved on the device**: an old price or an item already taken would mislead.
  Reservations and notes are saved, because people open them inside a store, often without a signal.
- **The app reserves one unit**, as it already did on friends' lists. Other quantities stay on the website.
- **The recipient can report a delivered note** (`POST /v1/gift-notes/{id}/report`), in the app and on the
  website, up to 10 a day. Before delivery the answer is 404, so nothing reveals that a note exists.
- **A report keeps its own copy of the text**, because the recipient may erase the note right after. It goes
  away 180 days after it is resolved, or with the author's account. The author is not told.
- **The maintainer** reads open reports at `GET /v1/admin/gift-note-reports` and closes them with
  `POST /v1/admin/gift-note-reports/{id}/resolve` (`ADMIN_TOKEN`). Blocking is ending the friendship
  (ADR-0044).

## Consequences

- Google Play's data safety form needs one more answer: "Messages > Other in-app messages".
- Nobody is alerted when a report arrives; the maintainer has to look, as with reports of lists.
- There is no push notice. The e-mail notices open the website.
- Migration 0017 adds a table.
