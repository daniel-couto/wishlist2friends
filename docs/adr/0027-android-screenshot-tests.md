# 0027. Android screenshot tests with Roborazzi

Date: 2026-12-05 · Status: Accepted

**Context.** The build prompt asks for screenshot tests with Roborazzi or Paparazzi. They must run in GitHub Actions on a plain Ubuntu runner, without an emulator, next to the Compose UI tests.

**Decision.** Roborazzi 1.81.0 on Robolectric 4.18.1 (native graphics mode).

- The same Robolectric test can click through a screen with the Compose test rule and then capture it, so one test covers behavior and pixels. Paparazzi renders through layoutlib and cannot run interaction tests.
- Paparazzi's current line is 2.0.0-alpha05 [Certeza: Maven Central metadata, 2026-12-05]; an alpha is a poor base for a gate.
- Baselines live in each feature's `src/test/screenshots/`. CI runs `verifyRoborazziDebug`. When a module has no baselines yet, CI records them and prints them in the log so they can be reviewed and committed.
- Tests pin the device (`w411dp-h891dp-xxhdpi`), SDK 35 and the light theme, so baselines do not depend on the runner.

**Consequences.** Intentional UI changes need new baselines (`./gradlew recordRoborazziDebug` in apps/android). Fonts render through Robolectric, so the images are close to, not identical with, a real device; they catch layout regressions, not pixel-exact styling.

**Alternatives.** Paparazzi (above). Emulator-based screenshots: slower, flaky on shared runners, and need hardware acceleration.
