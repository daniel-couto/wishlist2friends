# Accessibility

Target: WCAG 2.2 level AA, for the website and the Android app.

## Automated checks (CI)

- Every Playwright flow runs axe-core with the WCAG 2.0, 2.1 and 2.2 A/AA rules.
- `e2e/a11y-pwa.spec.ts` sweeps all signed-out pages in light and dark mode, and all signed-in pages at phone width (390 × 844) in both modes.
- Result on 2026-12-05: no violations [Certeza: local run with Chrome, 11/11 E2E tests].
- Automated tools find only part of the problems, so the manual review below still matters.

## Manual review (2026-12-05)

Reviewed in code, not with a screen reader on a device:

- The page language is `pt-BR`, there is a "Pular para o conteúdo" link, and focus has a visible outline color (`--focus`).
- Text and background colors are WCAG AA pairs (`globals.css`).
- Forms use labels, and errors are announced with `role="status"` or `role="alert"`.
- Android: screens use Material 3 components with text labels; the Pix QR code has a content description; buttons have text, not icons only.

## Still to do

- A pass with TalkBack (Android) and NVDA or VoiceOver (web) on real devices.
- Android: font scaling at 200% has not been checked on a device.
