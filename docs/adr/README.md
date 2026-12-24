# Architecture Decision Records

Short records of decisions that are expensive to reverse. Format: context, decision, alternatives, consequences.
Confidence tags: `[Certeza]` verified fact, `[Provável]` strong inference, `[Chute]` educated guess.

| #                                                    | Title                                                                  | Status                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------- |
| [0001](0001-record-architecture-decisions.md)        | Record architecture decisions                                          | Accepted                               |
| [0002](0002-monorepo-pnpm-turborepo.md)              | Monorepo with pnpm workspaces and Turborepo                            | Accepted                               |
| [0003](0003-runtime-and-typescript-version.md)       | Node 26 LTS and TypeScript 6.0                                         | Accepted                               |
| [0004](0004-lint-and-format.md)                      | ESLint (type-aware) + Prettier                                         | Accepted                               |
| [0005](0005-backend-architecture.md)                 | NestJS + Fastify, hexagonal modules checked by dependency-cruiser      | Accepted                               |
| [0006](0006-api-and-worker-single-image.md)          | api and worker as one image with two roles                             | Accepted                               |
| [0007](0007-orm-drizzle.md)                          | Drizzle ORM behind repositories                                        | Accepted                               |
| [0008](0008-jobs-pg-boss.md)                         | Background jobs with pg-boss on Postgres                               | Accepted                               |
| [0009](0009-contract-zod-openapi.md)                 | Zod schemas as the HTTP contract; OpenAPI generated from them          | Accepted                               |
| [0010](0010-authentication.md)                       | Authentication with Better Auth                                        | Accepted                               |
| [0011](0011-hosting-self-hosted-notebook.md)         | Hosting on the maintainer's notebook behind Cloudflare Tunnel          | Accepted                               |
| [0012](0012-testing-strategy.md)                     | Testing strategy                                                       | Accepted                               |
| [0013](0013-logging-and-health.md)                   | Structured logging, correlation ids, health checks                     | Accepted                               |
| [0014](0014-postgres.md)                             | PostgreSQL 19 as the only datastore                                    | Accepted                               |
| [0015](0015-domain-events-outbox.md)                 | Domain events through a transactional outbox                           | Accepted (implemented in Phase 2)      |
| [0016](0016-privacy-by-default.md)                   | Privacy by default, secret reservations, export and erasure            | Accepted                               |
| [0017](0017-web-architecture.md)                     | Web app: Next.js on the same origin as the api                         | Accepted                               |
| [0018](0018-product-extraction-and-ssrf.md)          | Product data from a URL behind an SSRF-safe client                     | Accepted                               |
| [0019](0019-windows-host.md)                         | Running the production stack on Windows (WSL 2 + Docker)               | Accepted                               |
| [0020](0020-catalog-and-matching.md)                 | Global catalog and product matching                                    | Accepted                               |
| [0021](0021-price-monitoring-and-alerts.md)          | Price monitoring and price-drop alerts                                 | Accepted                               |
| [0022](0022-official-store-apis.md)                  | Official store APIs: Mercado Livre adapter deferred                    | Proposed (blocked)                     |
| [0023](0023-friendships-and-moderation.md)           | Friendships, friend access and moderation                              | Accepted                               |
| [0024](0024-pools-pix-without-intermediation.md)     | Pools with Pix, without payment intermediation                         | Accepted                               |
| [0025](0025-mobile-tokens.md)                        | Android sign-in: short-lived access tokens and rotating refresh tokens | Accepted                               |
| [0026](0026-android-architecture.md)                 | Android app architecture, network client and offline cache             | Accepted                               |
| [0027](0027-android-screenshot-tests.md)             | Android screenshot tests with Roborazzi                                | Accepted                               |
| [0028](0028-pwa.md)                                  | Installable website (PWA) without offline data                         | Accepted                               |
| [0029](0029-legal-pages-and-account-deletion.md)     | Privacy policy, terms of use and the public account deletion page      | Accepted (pending lawyer review)       |
| [0030](0030-security-hardening-and-observability.md) | Security hardening and observability for a one-person deployment       | Accepted                               |
| [0031](0031-android-release-signing.md)              | Android release builds and signing                                     | Accepted                               |
| [0032](0032-push-notifications-deferred.md)          | Push notifications (FCM) deferred until after launch                   | Accepted                               |
| [0033](0033-brand-wish2friends.md)                   | Brand renamed to Wish2Friends                                          | Accepted                               |
| [0034](0034-data-minimization.md)                    | Data minimization and retention limits                                 | Accepted                               |
| [0035](0035-pool-safety-briefing.md)                 | Safety briefing before pools; Pix keys for confirmed friends only      | Accepted (texts pending lawyer review) |
| [0036](0036-email-provider-resend.md)                | E-mail provider changed from Brevo to Resend                           | Accepted                               |
| [0037](0037-in-app-feedback.md)                      | In-app feedback and the maintainer's inbox                             | Accepted                               |
| [0038](0038-store-suggestions.md)                    | "Outras lojas": friends suggest other places to buy an item            | Accepted (texts pending lawyer review) |
| [0039](0039-google-sign-in.md)                       | Google sign-in on the web, and accounts that already exist             | Accepted (texts pending lawyer review) |
| [0040](0040-friend-request-links.md)                 | Reusable links that ask for friendship, approved one by one            | Accepted (texts pending lawyer review) |
| [0041](0041-product-autocomplete.md)                 | Product autocomplete and personal descriptions                         | Accepted (texts pending lawyer review) |
| [0042](0042-android-catches-up.md)                   | The Android app catches up with the website                            | Accepted                               |
| [0043](0043-google-sign-in-android.md)               | Google sign-in in the Android app                                      | Accepted                               |
| [0044](0044-first-play-release-scope.md)             | Scope of the first Google Play release                                 | Accepted                               |
| [0045](0045-backups-google-drive.md)                 | Nightly backups go to Google Drive                                     | Accepted (texts pending lawyer review) |
| [0046](0046-my-reservations.md)                      | "Minhas reservas": what a person promised to give, in one place        | Accepted (texts pending lawyer review) |
| [0047](0047-gift-ideas-within-a-budget.md)           | "Mimos até R$ X", and the giving module                                | Accepted (texts pending lawyer review) |
| [0048](0048-price-drops-for-friends.md)              | "Baixaram de preço" for friends, and opt-in notices                    | Accepted (texts pending lawyer review) |
| [0049](0049-gift-notes.md)                           | The "porque sim" note, shown only after delivery                       | Accepted (texts pending lawyer review) |
| [0050](0050-weekly-wish.md)                          | "Desejo da semana"                                                     | Accepted (texts pending lawyer review) |
| [0051](0051-giving-in-the-app-and-note-reports.md)   | "Presentear" in the Android app, and reports of notes                  | Accepted (texts pending lawyer review) |
| [0052](0052-blocking-people.md)                      | Blocking a person                                                      | Accepted (texts pending lawyer review) |
