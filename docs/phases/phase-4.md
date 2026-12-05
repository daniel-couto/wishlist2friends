# Phase 4 — Android app: summary

Date: 2026-12-05

## Done

- **API**: Android sign-in with 15-minute access tokens and single-use, rotating refresh tokens; reuse revokes the session (ADR-0025). The contract is also published as OpenAPI 3.0.3 (`packages/contracts/openapi-3.0.json`) for the Kotlin generator.
- **Project** (`apps/android`, ADR-0026): Gradle 9.9.3, AGP 9.5, Kotlin 2.5, one version catalog, convention plugins in `build-logic`, modules `app`, `core:{model,network,data,designsystem,testing}`, `feature:{auth,wishlist,product,friends,pool}` and `konsist`.
- **Generated client**: Retrofit + kotlinx.serialization, generated from the contract on every build.
- **Screens** (pt-BR string resources, ready for other languages):
  - sign-in (account creation and password reset open the website);
  - my lists, create a list, list detail;
  - "Compartilhar" from any app: preview, choose a list, add (queued with WorkManager, so it works offline);
  - friends, invite by link (Android share sheet), a friend's lists, a friend's list with reserve and cancel;
  - pool: progress, Pix QR code and "copia e cola", 24-hour key-change warning, declare and withdraw a contribution.
- **Offline read cache**: Room snapshot per screen; saved data shows at once, with a banner when the refresh fails. Sign-out clears tokens and cache.
- **Security**: tokens encrypted with a Keystore AES-GCM key; HTTPS only in release (cleartext only to the emulator host in debug); no Android backups.
- **Quality**: ktlint, detekt, Konsist architecture tests, ViewModel tests (Turbine), Compose UI and screenshot tests on Robolectric with Roborazzi (ADR-0027), OkHttp MockWebServer tests for token refresh. CI: `.github/workflows/android.yml`, only on Android or contract changes.

## Not done / pending

- Google sign-in in the app: needs an Android OAuth client in Dan's Google Cloud account.
- Owner tools in the app (create pools, confirm contributions, edit Pix, list settings, reports): still on the web.
- Accepting an invite inside the app (App Links need the final domain).
- Release signing and Play Store listing: Phase 5; the Play developer account is paid (Dan decides).
- The release build points to a placeholder origin until the domain is bought; `applicationId` `app.wishlist2friends` is provisional.
- The app has not been run on a device or emulator yet: only built and tested in CI (the agent's environment cannot reach Google's Maven repository).

## Commands (in `apps/android`, JDK 17 and the Android SDK installed)

| Command                                                                         | What it does                                                                |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `./gradlew assembleDebug`                                                       | Debug APK (`app/build/outputs/apk/debug/`), talks to `http://10.0.2.2:3000` |
| `./gradlew testDebugUnitTest :core:model:test :core:network:test :konsist:test` | Unit, UI (Robolectric) and architecture tests                               |
| `./gradlew ktlintCheck detekt`                                                  | Style and static analysis (`ktlintFormat` fixes style)                      |
| `./gradlew verifyRoborazziDebug` / `recordRoborazziDebug`                       | Check or update screenshot baselines                                        |
| `./gradlew :core:network:openApiGenerate`                                       | Regenerate the client after `pnpm build` changed the contract               |

## Risks and assumptions

- [Certeza] CI builds the debug APK and passes ktlint, detekt, unit/UI tests, Konsist and screenshot verification (run on commit f24895f).
- [Certeza] The generated client compiles against the current contract; a contract change that breaks the app fails the Android check.
- [Provável] Sign-in, refresh and offline cache work end to end on a device: each piece is tested in isolation (MockWebServer, fakes), but nothing has run against a live API from a phone.
- [Provável] minSdk 26 covers nearly all active Android devices in Brazil.
- [Provável] Robolectric 4.18.1 does not support API 37 yet, so tests run on API 35; screenshots are close to a real device, not identical.
- [Chute] The provisional `applicationId` `app.wishlist2friends` is free on the Play Store.
- Risk: Hilt 2.61 needs a newer `kotlin-metadata-jvm` for Kotlin 2.5 (added to the processor path). A Hilt release that bundles it makes this workaround removable.
