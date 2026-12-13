# ADR-0032: Push notifications (FCM) deferred until after launch

- Status: Accepted
- Date: 2026-12-05

## Context

The build prompt lists optional FCM push notifications for Phase 5. Price-drop alerts already reach
owners by e-mail. Push would add a Firebase project, a server credential (service account), device
tokens as new personal data (data map, privacy policy and Play Data safety), and Google Play
services on the device.

## Decision

Dan chose to ship without push and revisit after launch.

When it comes back, the intended shape is: a `device_tokens` table (user, token, platform, last
seen), registered by the app after sign-in and deleted on sign-out and account deletion; the worker
sends through the FCM HTTP v1 API from the same jobs that send e-mails; notification categories the
user can turn off; Android 13+ runtime permission asked only when the user enables a category.

## Consequences

No Firebase dependency, credential or extra personal data for launch. Alerts depend on e-mail
delivery (Resend since ADR-0036; Brevo before).
