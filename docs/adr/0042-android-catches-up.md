# ADR-0042: The Android app catches up with the website

- Status: Accepted
- Date: 2026-12-23

## Context

Product autocomplete (ADR-0041), friend request links (ADR-0040) and "Outras lojas" (ADR-0038)
shipped on the website only. Until now the app could add an item only through Android's share sheet.
Dan asked to update the app too. The API already serves all three to signed-in devices, so nothing
changes on the server.

## Decision

- **Adding an item** follows the website: one field for a name or a link, suggestions while typing,
  "Usar descrição pessoal" always available, and a form to check before saving. The app leaves out the
  price alert, the currency and the image and brand fields; those can be edited on the website.
  Unlike sharing a link, this path needs a connection: the item is saved while the person waits.
- **Requests for friendship** appear on top of the Friends tab, whose label shows how many are waiting.
  The app looks again each time it comes to the front, because there is no push (ADR-0032). Approving
  keeps the two steps of the website. The requests carry other people's e-mails, so they stay in
  memory: never in the offline cache, and dropped on sign-out.
- **"Outras lojas"** is its own screen and module (`:feature:stores`), opened from an item on the
  person's list or a friend's. The same warnings, the host in bold and the leaving-the-app step apply.
  Links are kept in the offline cache like the rest of the list.
- **Amounts typed with a dot** ("12.50") now read as R$ 12,50. Many Android number keyboards offer only
  the dot, and the app used to read that as R$ 1.250,00, including in "já contribuí" of a pool.

## Consequences

- Opening `/pedido/<token>` still leads to the website. Android only lets an app open its site's links
  after checking the app's signing certificate against a file on the site, and that certificate exists
  only after the first upload to Google Play.
- Google sign-in on Android is separate work, because it changes the server too (ADR-0043).
