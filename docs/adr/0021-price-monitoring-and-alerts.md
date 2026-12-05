# 0021. Price monitoring and price-drop alerts

Date: 2026-12-05 · Status: Accepted

**Context.** Prompt §1.5 and §5.2: periodic price checks that are polite to stores, history per offer, optional e-mail when the price falls below a limit.

**Decision.**

- Worker job `catalog.refresh-prices` every 10 minutes takes up to 30 due offers (oldest first). Each offer is checked about once a day (24 h ± 10 % jitter). Checks go through the same pipeline as previews: SSRF-safe client, robots.txt, per-domain rate limit, store collection policy.
- Failures back off exponentially (2 h, 4 h, … up to 7 days). Five failures in a row, or a permanent refusal (robots.txt, collection disabled, blocked destination), mark the offer **unmonitorable**: the UI shows the last known price with its date. A later successful read (e.g. someone adds the link again) reactivates it. Our own limiter saying "not now" is not a failure.
- A price point is stored only when the price changes (plus the first observation), which keeps history small.
- A lower price in the same currency raises `catalog.price_dropped` in the same transaction (outbox, ADR-0015). The wishlist module e-mails owners whose item has `price_alert_below_cents` ≥ new price, once per lower price (`last_alerted_price_cents`); changing the limit re-arms it.
- Prices typed by hand are never treated as store observations; such offers are checked soon after creation.
- Job metrics are structured log fields per run: checked, updated, failed, skipped, drops, and ok/failed per store domain.
- Conditional requests (`If-None-Match`/`If-Modified-Since`) are not used yet: the SSRF-safe client does not expose those headers and responses, and one request per offer per day is already light. Revisit if a store asks.

**Consequences.** Up to 4,320 checks a day before offers start to queue; enough for a free app on a notebook. Alerts depend on the SMTP provider still to be chosen.
