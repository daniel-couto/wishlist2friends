# 0020. Global catalog and product matching

Date: 2026-12-05 · Status: Accepted

**Context.** Prompt §6: one canonical product across stores, linked by trustworthy evidence, never by guesswork; variants (110/220 V, sizes, capacities) must stay apart; admins must fix mistakes without losing history.

**Decision.**

- Tables `products` (canonical), `offers` (product × store URL, unique URL, last price, monitoring state) and `price_points`. A wishlist item points at its **offer** (`wishlist_items.offer_id`), not at the product, so when an admin moves an offer the items follow it; the product is always `offer.product_id` (merged products are resolved through `merged_into_id`).
- Matching order, as small specifications (`catalog/domain/matching.ts`):
  1. same canonical URL → same offer;
  2. valid GTIN (check digit verified, normalized to GTIN-14) → automatic link;
  3. normalized brand + MPN, with no conflicting GTIN and the same variant tokens → automatic link;
  4. title similarity with `pg_trgm` (≥ 0.55) + compatible brand + same variant tokens + price within ×2 → **suggestion only**: the preview asks "is it this one?" and the item links to it only if the user confirms (`user_confirmed`);
  5. otherwise a new "local" product.
- `match_method` and `match_confidence` are stored on the item. Linking runs synchronously when an item is added or its URL changes, through a `CatalogLinker` port (catalog's public API `catalog.public.ts`); it is best effort: if it fails, the item is saved without a link.
- Title normalization (`@w2f/domain`): lowercase, no accents, units glued and unified (`127v` → `110v`, `1,5 L` → `1.5l`, `55 polegadas` → `55pol`), marketing noise removed ("frete grátis", "original", …). Property tests check idempotence.
- Admin endpoints (`ADMIN_TOKEN`): merge product A into B (offers move, A keeps a pointer, history kept) and split an offer into a new product.
- The `pricing` module listed in the prompt lives inside `catalog` for now (offers and their prices change together); it can be split when it grows.

**Consequences.** Products without GTIN/MPN from different stores stay separate unless a user confirms a suggestion; that favours correctness over coverage. Thresholds are constants in code and logged with each link.

**Alternatives.** Automatic merges on title similarity (rejected: variants); a search engine for matching (another service to run).
