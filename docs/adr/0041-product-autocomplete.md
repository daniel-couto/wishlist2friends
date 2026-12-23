# ADR-0041: Product autocomplete and personal descriptions

- Status: Accepted (privacy text pending lawyer review)
- Date: 2026-12-23

## Context

Dan asked for a product base that does not depend on a store: type a product, the site completes it;
if it is unknown, the site asks for a store link and registers it; pasting a link from the start
stays possible. He also proposed two kinds of entry, so that something like "my mother's medicine"
never leaks into the shared base: an existing product, or a personal description.

The catalog (ADR-0020) already existed, and items without a link never created a product. But items
_with_ a link created the product with the title, brand and image sent by the browser, which the
user may have edited. Suggesting those would publish personal text.

## Decision

- **One field** takes a name or a link. A name searches the catalog; a link is read as before; "Usar
  descrição pessoal" is always available and saves only to the person's list.
- **Only text read from a store page by our server is suggested.** `products.listed_at` marks products
  whose title, brand and image came from the page. The preview keeps its reading in memory for 30
  minutes and saving the item uses it instead of the text the browser sends. On a miss (restart,
  older products), the daily price check fills it in. The page's data replaces the typed data.
- **The page must look like a product**: a title plus a price or a valid GTIN. A link to a shared
  document has a title too, and must not become a suggestion.
- The "is it this one?" suggestion of ADR-0020 now also considers listed products only.
- **No minimum catalog size.** An empty result already leads to the link or the description.
- **Search**: every typed word must start a word of the title, or `pg_trgm` word similarity ≥ 0.6
  (typos). It uses the existing trigram index. Six results, with photo, full title, brand and
  store, so variants can be told apart. Nothing says who added a product.
- **`POST /v1/products/search`**, signed-in only, 120 per minute per person. POST keeps what people type
  out of URLs and access logs; the text is not stored.
- **Picking a product reads its store page again**, so the price is current. If the store does not
  answer, the known name, photo and link are used and the price is left blank.

## Consequences

- Stores that block automated reading never feed the suggestions, even when many people paste them.
- With few users, a suggestion may let someone guess that a friend added that product.
- Existing products appear after their next successful price check (about a day after the deploy).
- There is no screen to hide an unwanted product yet; that needs the database for now.
- The Android app keeps its current form; the endpoint is ready for it.
- Migration 0012 only adds a nullable column.

## Alternatives

- Letting users publish typed products: rejected, because of the leak and because it needs moderation.
- Trusting a "came from the page" flag sent by the browser: rejected, the client can send anything.
