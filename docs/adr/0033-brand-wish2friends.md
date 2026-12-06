# ADR-0033: Brand renamed to Wish2Friends

- Status: Accepted
- Date: 2026-12-06

## Context

The product was built as "Wishlist2Friends". Dan found the domain `wish2friends` available and chose
to register it, so the brand follows the domain. Nothing is published yet: no Play Store upload, no
public site, no users. The Android `applicationId` can never change after the first upload, so this
is the last cheap moment to rename it.

## Decision

- Visible name everywhere (web, Android app name, e-mails, legal pages, OpenAPI title, bot user
  agent `Wish2FriendsBot`, docs): **Wish2Friends**.
- Site domain in examples and defaults: `wish2friends.com.br`.
- Android `applicationId`, `namespace` and Kotlin packages: `br.com.wish2friends` (the reversed site
  domain), replacing the provisional `app.wishlist2friends`.
- Technical names follow: npm workspace root `wish2friends`, Gradle root project, data export format
  `wish2friends-export`, export file name, release artifact name. The `w2f` / `W2F` prefixes stay,
  since they still match the initials.
- The GitHub repository keeps its name `daniel-couto/wishlist2friends` until Dan renames it; links
  to it are unchanged.

## Consequences

One rename PR touching about a hundred files, most of them Kotlin package moves. The two Roborazzi
baselines may need re-recording if the brand text appears on them. Any data export made before this
change carried the old format id; there were no users, so no compatibility shim.
