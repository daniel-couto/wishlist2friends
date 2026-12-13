# Phase 5 — PWA, accessibility, legal, hardening and Play Store readiness: summary

Date: 2026-12-05

Delivered as four independent pull requests from `main`: #8 (PWA, accessibility, icons), #9 (legal
pages and account deletion), #10 (security hardening and observability), #11 (release builds and the
Play Store guide, plus this summary).

## Done

- **Installable site (PWA)** (#8, ADR-0028): web manifest, brand icons (also the Android adaptive
  launcher icon), a service worker that only serves an offline page (never caches pages or API
  answers). The Android theme now uses the same brand accent as the site.
- **Accessibility** (#8, `docs/accessibility.md`): automated axe sweep of public and signed-in pages
  in light and dark mode, plus a manual review. No violations left in the swept pages.
- **Legal** (#9, ADR-0029): `/privacidade`, `/termos`, `/excluir-conta` (public deletion page that
  Google Play requires), footer links, sign-up notice, an Account tab in the Android app linking to
  them. Operator name and contact e-mail come from `LEGAL_OPERATOR_NAME` and `CONTACT_EMAIL`.
  Play Data safety answers in `docs/privacy/play-data-safety.md`.
- **Security** (#10, ADR-0030): fixed two real issues, both confirmed by tests that fail on `main`:
  session cookies and URL tokens (share links, invites, password reset, e-mail and OAuth codes) were
  written to the API request log; Android sign-in rate limiting keyed on a spoofable IP. Added CSP,
  HSTS and COOP; containers without privilege escalation or Linux capabilities; capped logs with
  at most 7 days of request logs; backups encrypted on the notebook before upload.
- **Observability** (#10, `docs/operations/observability.md`): JSON logs with request ids,
  three external alerts (site, worker, nightly backup), `jq` recipes, Cloudflare dashboard.
- **Play Store readiness** (#11, ADR-0031): release signing from secrets, a manual "Android release"
  workflow that produces a signed `.aab`, an unsigned R8 release bundle on every Android CI run,
  and `docs/release/play-store.md` with the store listing text and App content answers.

## Not done / pending

- **Push notifications (FCM)**: deferred until after launch by Dan's decision (2026-12-05); price
  alerts stay by e-mail. Design notes in ADR-0032.
- **Dan's accounts and decisions**: domain; notebook setup; Resend (ADR-0036); `LEGAL_OPERATOR_NAME` and
  `CONTACT_EMAIL`; rclone crypt passwords; Play developer account (paid) and 12 testers for 14 days;
  upload key and GitHub secrets; final `applicationId`.
- **Lawyer review** of the privacy policy, terms and the pool flow before public launch.
- **Screen readers and zoom**: TalkBack and NVDA runs and 200% text size are manual checks still to
  do (`docs/accessibility.md`).
- **Store graphics**: feature graphic and phone screenshots.
- Not attempted: native account deletion inside the app (links to the site, which Play accepts),
  read-only container filesystems, edge rate-limiting rules, an external penetration test.

## Risks and assumptions

- [Certeza] The log leak and the spoofable rate-limit key existed on `main` and are fixed in #10
  (red-green tests).
- [Certeza] Play requires the in-app deletion path and a web deletion page; an in-app link to the
  web page is accepted (Play Console Help 13327111).
- [Certeza] New personal Play accounts need a 12-tester, 14-day closed test (Help 14151465).
- [Provável] R8 keeps the app working: the release bundle builds, and the libraries ship their own
  keep rules, but the minified app has not run on a device yet. Install the first internal-testing
  build and walk through sign-in, lists and a pool before inviting testers.
- [Provável] The legal texts match the code and the data map; they are not legal advice.
- [Chute] The Play "Financial features" answer (no financial features): the app shows Pix codes but
  moves no money. Re-read Play's options when filling the form.
- The CSP still allows inline scripts (nonces are incompatible with Partial Prerendering); it blocks
  other origins, framing and plugins.

## Commands

```bash
pnpm lint && pnpm typecheck && pnpm test                    # whole monorepo
pnpm --filter api test:integration                          # needs Docker
pnpm build && PW_CHANNEL=chrome pnpm --filter web exec playwright test   # E2E against the production build
cd apps/android && ./gradlew ktlintCheck detekt testDebugUnitTest verifyRoborazziDebug :app:bundleRelease
```

Release: GitHub > Actions > Android release > Run workflow (site address as input).
