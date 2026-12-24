# ADR-0043: Google sign-in in the Android app

- Status: Accepted (needs an OAuth client only the maintainer can create)
- Date: 2026-12-24

## Context

The website signs people in with Google (ADR-0039); the app only had e-mail and password (ADR-0025).
Someone who joined through Google had to create a password on the website to use the app at all.

## Decision

- **On the phone**, Credential Manager (`androidx.credentials` 1.6.0 and `googleid` 1.2.1, Google's
  current API for this) shows the account chooser and returns an ID token. The app asks for it with
  the **web** client id, so the token's audience is the one the server already accepts. The Android
  OAuth client in Google Cloud only proves that the app is ours; its id appears nowhere in the code.
- **On the server**, `POST /v1/mobile/google-sign-in` takes the ID token and the nonce, and Better Auth
  checks Google's signature, the audience, the expiry and the nonce. Account rules are the same code
  as the website's: no link to an unconfirmed account, no session for an address Google did not
  verify, "Google conectado" e-mail when a password account gains Google, no photo and no tokens kept.
  The answer is the usual token pair of ADR-0025. The per-IP limit is shared with password sign-in.
- **`GET /v1/mobile/config`** tells the app the client id, or null. The button shows only when there is
  one, so turning Google on or off needs no new release. It has its own flag,
  `GOOGLE_ANDROID_SIGN_IN` (default off): without the Android OAuth client the button would fail, and
  the website can be ready first.
- **The first sign-in creates the account**, so the button carries the website's notice with links to
  the terms and the privacy policy.
- Closing the chooser is not an error. Each attempt has a fresh random nonce.

## Consequences

- `test/integration/mobile-google-sign-in.test.ts` runs the endpoint against a fake Google key and pins
  the rules above. The chooser itself can only be tested on a phone with the real OAuth client.
- The nonce is chosen by the app and sent with the token. It ties a token to one request, but the
  server does not remember used nonces: a stolen ID token (it lives about an hour and travels only over
  TLS) could be replayed together with its nonce. Server-issued, single-use nonces would close that; we
  judged it not worth a table now.
- The app does not call `clearCredentialState()` on sign-out. That resets automatic sign-in, which the
  app does not use: the chooser always asks.
- The Google libraries are new code in the app from Google Play services; the Data safety answers now
  list OAuth among the account creation methods.

Sources: developer.android.com "Implement Sign in with Google" and the `androidx.credentials` release
notes; developers.google.com `googleid` release notes (read 2026-12-23).
