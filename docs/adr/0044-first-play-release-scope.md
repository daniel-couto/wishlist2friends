# 0044. Scope of the first Google Play release

Date: 2026-12-24 · Status: Accepted

## Context

Preparing the first upload to Google Play, two Play rules did not match the app as it was:

- **Financial features.** Every app declares them, and "Crowdfunding and chit funds" is one of the
  options. Play asks for an organization account from apps with financial products and services. Our
  pools (ADR-0024) move no money, but the app showed a friend's Pix code and a collection target, so
  "no financial features" would have been hard to defend, and Dan's account is probably personal.
- **User-generated content.** Play expects a way to report content and to block people inside the app.
  The app could only report store links; reporting a list and ending a friendship were web-only.

## Decision

- **Pools stay out of the app for now** (Dan, 2026-12-24). `POOLS_ENABLED` in `app/build.gradle.kts` is
  false: no button and no route. The website is unchanged, and so is the pool code in the app.
- **The app can report a friend's list and end a friendship**, with the endpoints the website uses.
  Ending a friendship is our "block": access ends at once on both sides, and the other person can only
  come back through a new request or invite. We do not add a separate block list.
- **The upload key is read from repository secrets**, not from a `play-release` environment (changes
  ADR-0031): GitHub offers environments on private repositories only on paid plans. The release
  workflow runs only from `main`.
- **Listing pictures come from the real screens.** `PlayListingScreenshotTest` renders them at
  1080 × 1920 with sample data, so a changed screen fails CI until its picture is updated.

## Consequences

- Turning pools on in the app later means answering the financial features form again, first.
- Someone who ended a friendship can still receive a new request from that person. Declining is silent
  (ADR-0040). If Play or users ask for more, a block list is the next step.
- Any workflow in this repository can read repository secrets. Only the maintainer can push here.

Sources, read on 2026-12-24: Play Console Help answers 13849271 (financial features), 13634885 (account
types) and 9876937 (user-generated content); GitHub Docs, "Managing environments for deployment".
