# 0018. Product data from a URL: structured data first, behind an SSRF-safe client

Date: 2026-12-05 · Status: Accepted

**Context.** Users paste store links. Fetching arbitrary URLs from our server is the main SSRF risk, and stores have terms and robots rules.

**Decision.**

- Extraction order: official store API (none yet) → JSON-LD `Product`/`ProductGroup`/`AggregateOffer` → Open Graph → HTML meta. Merged field by field; each field records its source. No CSS-selector scraping. The user reviews and edits every field before saving; a failed extraction falls back to the manual form keeping the link.
- Every outbound request goes through `SafeHttpClient`: http(s) only, default ports only, DNS resolved once and pinned, every resolved address must be public unicast (ipaddr.js), redirects followed manually and revalidated (max 3), timeout, response-size cap, content-type allowlist.
- `robots.txt` honoured (RFC 9309) for our user agent `Wishlist2FriendsBot`, which links to a page describing the bot; per-domain rate limit; a store registry can switch collection off per domain.
- Images are served through `/v1/images`, an HMAC-signed proxy (no SVG), so friends' browsers never contact stores directly and URLs cannot be forged into an open proxy.
- Per-user limit on `/v1/extract` (20/min).

**Consequences.** Some stores block bots or render prices client-side; their items need manual input. Real-store HTML fixtures are still missing (the build sandbox has no access to stores) and must be added from the maintainer's machine.
