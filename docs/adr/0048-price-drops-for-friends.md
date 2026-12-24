# ADR-0048: "Baixaram de preço" for friends, and opt-in notices

- Status: Accepted (texts pending lawyer review)
- Date: 2026-12-24

## Context

A lower price is a good reason to give something now, without waiting for a birthday. Until now only the
list's owner could be told about it (price alert, ADR-0020). Dan asked for the same for friends, with
notices only for people who turn them on.

## Decision

- **`/presentear` shows "Baixaram de preço"** (`GET /v1/price-drops`): friends' items whose cheapest store
  now costs at least 5% less than the cheapest store did a week ago. An offer we have known for less than a
  week counts with its first price, so finding a cheaper store is not shown as a drop. The page shows the
  old price of the week before, never a store's own "de/por".
- **It also shows what the person reserved and has not bought**: that is when the news is most useful.
- **The e-mail is off by default** and is turned on in Conta (`gift_notices`). The worker sends it on
  `catalog.price_dropped`, only to someone for whom the product is on that page at that moment.
- **At most one e-mail in 24 hours per person**, reserved with an atomic update before sending. If sending
  fails, the reservation is undone and the job runs again.
- **The e-mail carries no names, items or prices** (ADR-0036). It links to the page.
- **The owner is told nothing** about who sees, receives or acts on these notices.

## Consequences

- Only items with a store we can read have drops. Items with a typed price never appear.
- A drop that happens inside the 24 hours has no e-mail of its own, but it is on the page.
- The Android app does not have the page yet; the e-mail opens the site.
