# 0022. Official store APIs: Mercado Livre adapter deferred

Date: 2026-12-05 · Status: Proposed (blocked on verification)

**Context.** Prompt §5.1 puts official APIs first, "after verifying terms". The first candidate is Mercado Livre's items API.

**What we could and could not verify on 2026-12-05.**

- [Certeza] Mercado Libre's developer documentation shows `GET https://api.mercadolibre.com/items?ids=…` with an `Authorization: Bearer $ACCESS_TOKEN` header in every example (developers.mercadolibre.com.mx, "Items & Searches").
- [Não verificado] Whether a token is required for public item reads, which OAuth grant an app without a seller login may use, rate limits, and the terms for showing prices in a third-party app: the Brazilian authentication pages and `api.mercadolibre.com` were not reachable from the build environment.
- [Certeza] Amazon PA-API 5 was replaced by the Creators API, which requires an associate account (noted in the prompt; eligibility unverified).

**Decision.** Do not ship an adapter built on unverified behaviour (prompt rule 4). The extraction chain already has the slot (`store_api` source, Strategy per source) and the store registry can set a domain's policy to `api`. To unblock: the maintainer creates a free Mercado Livre developer app (this needs his account, rule 9) and runs one test request; the adapter then gets fixtures from real responses.

**Consequences.** Mercado Livre pages keep going through JSON-LD/Open Graph, which may be blocked or partial.
