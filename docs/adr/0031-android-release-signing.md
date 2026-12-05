# ADR-0031: Android release builds and signing

- Status: Accepted
- Date: 2026-12-05

## Context

Publishing on Google Play needs a signed Android App Bundle with a growing `versionCode` and the
production site address baked in. The agent's environment cannot build Android (ADR-0026), and the
maintainer should not need a local Android toolchain to release. Signing material must never enter
the repository.

## Decision

- Play App Signing: Google holds the app signing key; the maintainer holds only an upload key.
- `app/build.gradle.kts` reads release inputs from Gradle properties (`w2f.*`) or environment
  variables (`W2F_*`): upload keystore path and passwords, `W2F_API_BASE_URL` (must be `https://…/`)
  and `W2F_VERSION_CODE`. Without a keystore the release bundle is built unsigned.
- Every Android CI run builds `:app:bundleRelease` (R8 on), so shrinking problems fail a pull request
  instead of a release.
- A manual workflow, `Android release`, restores the keystore from secrets of the `play-release`
  GitHub environment, builds the signed bundle with `versionCode = run number` and keeps it as an
  artifact for 30 days. Uploading to Play stays manual.

## Consequences

- Releasing needs only a browser: run the workflow, download the `.aab`, upload it in Play Console.
- Automated upload (Play Developer API) is left out: it needs a service account with release rights,
  one more credential to guard, for a release cadence of a few times a year.
