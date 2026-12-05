# Phase 2 — Catalog, offers and price alerts: summary

Date: 2026-12-05

## Done

- **Global catalog** (ADR-0020): canonical products, offers per store URL, matching by URL → GTIN (check digit) → brand + MPN → title similarity (`pg_trgm`, suggestion only, the user confirms). Variants (voltage, size, capacity) never merge. Each item stores `match_method` and `match_confidence`.
- **Admin**: merge two products and split an offer into a new product (`ADMIN_TOKEN`), keeping history.
- **Price monitoring** (ADR-0021): worker job every 10 minutes, up to 30 due offers per run, each offer about once a day, per-domain rate limit, exponential backoff, offers marked unmonitorable after 5 failures or a permanent refusal. Per-store counts in structured logs.
- **History**: a price point on each change; public `GET /v1/offers/:id/price-history` (180 days); step chart on the owner and shared pages.
- **Best offers**: up to 3 offers of the same product on each item.
- **Price-drop alert**: the owner sets "avise abaixo de R$ …"; the transactional outbox (ADR-0015, now implemented) delivers `catalog.price_dropped` to the wishlist module, which e-mails once per lower price. The limit never appears on shared pages.
- **Tests**: 117 api unit/HTTP, 31 api integration, 48 domain, 17 extractors, 3 contracts, 16 web unit, 7 end-to-end scenarios.

## Pending

- **Mercado Livre official API** (ADR-0022): its docs show every `items` request with an OAuth access token; the API and the Brazilian docs were not reachable from the build environment, so rate limits and display terms are unverified. Needs Dan to create a free developer app at developers.mercadolivre.com.br and run the check below.
- Still from Phase 1: SMTP provider choice (alerts and sign-up need it), domain, notebook setup.
- Conditional GET for price checks; headless-browser rendering is out of scope.

## Risks

- Stores that block bots leave offers unmonitorable; the UI shows the last price with its date.
- Title suggestions depend on users confirming; without GTIN/MPN the catalog stays fragmented (intended trade-off).
- Alerts are at-least-once; the `last_alerted_price_cents` check prevents repeats for the same price.

## Assumptions

- [Certeza] Mercado Libre documents `GET /items?ids=…` with `Authorization: Bearer $ACCESS_TOKEN` (developers.mercadolibre.com.mx, "Items & Searches", read 2026-12-05).
- [Provável] One request per offer per day stays well inside store tolerance.
- [Chute] 0.55 trigram similarity is a reasonable first threshold; tune with real data.

## Commands

```bash
pnpm install && pnpm build
pnpm lint && pnpm typecheck && pnpm arch:check && pnpm test
pnpm test:integration                       # Docker
pnpm --filter @w2f/web test:e2e             # PW_CHANNEL=chrome to use installed Chrome
# Mercado Livre access check (on Dan's machine, after creating the app and getting a token):
curl -s -o /dev/null -w '%{http_code}\n' 'https://api.mercadolibre.com/items?ids=MLB0000000000'
curl -s -H "Authorization: Bearer $ML_TOKEN" 'https://api.mercadolibre.com/items?ids=MLB0000000000' | head -c 400
```
