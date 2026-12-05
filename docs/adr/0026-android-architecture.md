# 0026. Android app architecture, network client and offline cache

Date: 2026-12-05 · Status: Accepted

**Context.** Phase 4 adds a native Android app (Kotlin, Jetpack Compose) maintained by one person next to the web app. It must use a client generated from the OpenAPI contract, keep a read cache for offline use, and accept products through Android's "Compartilhar" sheet. Google's Maven repository is not reachable from the agent's environment, so the app is built and tested only in GitHub Actions.

**Decision.**

- **Modules.** `:app` (navigation, Application, share intent), `:core:model` (plain Kotlin models), `:core:network` (generated client + auth), `:core:data` (repositories, Room cache, token storage, WorkManager), `:core:designsystem` (theme and shared components), `:core:testing` (fakes and rules), and one module per area: `:feature:auth`, `:feature:wishlist`, `:feature:product`, `:feature:friends`, `:feature:pool`.
  - `:feature:auth` is an addition to the module list of the build prompt; sign-in did not fit any of the other features.
  - Features never depend on each other. They expose typed routes and callbacks, and `:app` wires navigation between them.
  - Only `:core:data` and `:app` see the generated client. Features see `:core:model` and repository interfaces.
  - These rules are Konsist tests (`:konsist`), so a violation fails CI.
- **Build.** Gradle 9.9.3, AGP 9.5 with its built-in Kotlin support, Kotlin 2.5.0, KSP 2.3.15, one version catalog, and convention plugins in `build-logic` (`w2f.android.application`, `.library`, `.compose`, `.feature`, `w2f.hilt`, `w2f.jvm.library`). compileSdk 37, targetSdk 36, minSdk 26 (Android 8.0: AES-GCM in the Keystore and `java.time` without desugaring) [Provável: covers nearly all active devices in Brazil].
- **Network: Retrofit, not Ktor.** openapi-generator 7.28.0 (`kotlin`, `jvm-retrofit2`, kotlinx.serialization, coroutines) generates the client from `packages/contracts/openapi-3.0.json` on every build, so the app cannot drift from the API.
  - Retrofit is the generator's most used Kotlin target, works with OkHttp's `Authenticator` for token refresh, and keeps the app JVM-only, which is all it needs.
  - Ktor would only pay off for Kotlin Multiplatform, which is not planned (the web app is Next.js).
  - Dates stay strings and UUIDs stay strings in the generated code: the app only displays them.
  - The generated `ApiClient` and auth helpers are skipped (`.openapi-generator-ignore`): they do not compile with two API-key schemes, and `ApiClient.kt` wires Retrofit itself.
- **Auth.** Tokens from ADR-0025. An OkHttp interceptor adds the access token; an `Authenticator` refreshes once on 401, serialized so one single-use refresh token is never sent twice. Tokens are AES-GCM encrypted with a Keystore key and stored in DataStore. Jetpack Security's `EncryptedSharedPreferences` is deprecated, so it is not used. Backups exclude everything.
- **Offline read cache.** Room holds one JSON snapshot of the app's own models per screen (my lists, a list, friends, a friend's lists, a friend's list, pools). Screens show the snapshot at once and refresh in the background; a failed refresh shows a banner over the saved data. Signing out clears the cache.
  - A snapshot per screen is simpler than mirroring the API's tables, and no screen queries across others. A snapshot that no longer parses after an update reads as missing. The database is destroyed on a schema change: it is a cache.
- **Share to add.** `MainActivity` accepts `ACTION_SEND` text, takes the first http(s) URL, and opens the add screen (after sign-in if needed). Adding is a WorkManager job with a network constraint and exponential backoff, so it survives no connection and the app being closed. The job reads the store page itself when the preview failed.
- **UI.** Compose with Material 3, typed Navigation Compose routes (`@Serializable`), Hilt ViewModels exposing `StateFlow`, and Coil 3 for images (through the API's image proxy when available). All texts are string resources in pt-BR (`values/`); other languages add `values-<lang>/`.
- **Quality gates.** ktlint 1.8.0 and detekt 1.23.8 run as plain CLIs (`./gradlew ktlintCheck detekt`), so no Gradle plugin has to keep up with AGP 9. Unit tests use JUnit 4, Turbine, kotlinx-coroutines-test and Robolectric; screenshots are ADR-0027.
- **CI.** `.github/workflows/android.yml` runs only when `apps/android/**`, `packages/contracts/openapi-3.0.json` or the workflow change.

**Consequences.**

- The app never compiles on the agent's machine. Every change is verified by CI; a red Android check blocks the PR like the others.
- Google sign-in, push notifications and the owner's tools (create a pool, confirm contributions, edit Pix) stay on the web for now. The app links to the website for account creation and password reset.
- The release build points to a placeholder origin until the domain exists, and the application id `app.wishlist2friends` is provisional until the first Play Store upload.

**Alternatives.**

- Ktor client: rejected for now (see above); revisit if Kotlin Multiplatform becomes a goal.
- Hand-written Retrofit interfaces: rejected; the prompt asks for a generated client, and generation removes a class of drift bugs.
- Room tables mirroring the API: rejected as more code and migrations for no screen that needs it.
- Koin instead of Hilt: Hilt is the prompt's choice and has compile-time checks.
