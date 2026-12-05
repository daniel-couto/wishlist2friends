# ADR-0029: Privacy policy, terms of use and the public account deletion page

- Status: Accepted (texts pending lawyer review before public launch)
- Date: 2026-12-05

## Context

The site and the Android app need, before launch:

- a privacy policy (LGPD art. 9: controller identity, purposes, retention, sharing, rights; also
  required by Google Play for apps that handle personal data);
- terms of use, mainly to state that pools never intermediate payments (ADR-0024);
- a channel for data subjects. The operator is a natural person processing data at small scale, so
  Resolução CD/ANPD nº 2/2022 art. 11 waives the data protection officer but § 1º still requires a
  communication channel;
- an account deletion path for Google Play. Play requires an in-app path and a web resource that
  works without the app; its FAQ accepts an in-app link to that web resource (Play Console Help
  answer 13327111, read 2026-12-05).

## Decision

- The three texts live as typed data in `apps/web/src/i18n/legal.pt-BR.ts` and render through one
  component. A second locale is another file of the same shape.
- The operator's name and contact e-mail come from `LEGAL_OPERATOR_NAME` and `CONTACT_EMAIL` at
  request time, never from the repository. A missing value renders a visible placeholder.
- `/excluir-conta` is public and indexable. Signed in, it offers the existing e-mail-confirmed
  deletion (Better Auth `delete-user`); signed out, a sign-in link that returns to it, plus
  writing to the contact e-mail from the account's address.
- The Android app gets an Account tab (replacing the bare "Sair" tab) with links to the policy, the
  terms, account management on the site and `/excluir-conta`, and the sign-out button.
- Sign-up shows a notice linking to both texts. No checkbox: the legal basis for account data is
  contract (art. 7, V), not consent; Pix details keep their own consent (ADR-0024).
- The service is for adults (18+). It avoids the extra duties for children's and teenagers' data
  (LGPD art. 14) and pools handling money between minors.
- Play Data safety answers are kept in `docs/privacy/play-data-safety.md`, next to the data map.

## Consequences

- A text change is a code change, reviewed and dated (`updatedAt`).
- Deleting from the app opens the browser; native in-app deletion would need a mobile endpoint
  that reproduces Better Auth's e-mail confirmation. Revisit if Play review objects.
- The texts are drafts by an engineer, not a lawyer. Review is a launch blocker, tracked in the
  phase summary.
