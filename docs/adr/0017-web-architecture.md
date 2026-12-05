# 0017. Web app: Next.js on the same origin as the api

Date: 2026-12-05 · Status: Accepted

**Context.** Phase 1 needs a web client for sign-in, lists, adding products and the shared page. One maintainer; the api already holds all rules.

**Decision.**

- Next.js 16.5 (App Router, Cache Components) in `apps/web`, built as a standalone Node server in its own image.
- **Same origin.** The browser talks only to the web origin. `next.config.ts` rewrites `/api/auth/*` and `/v1/*` to the api (`API_INTERNAL_URL`, compiled in at build time). Cookies stay first-party with `SameSite=Lax`; no CORS. Cloudflare Tunnel routes the public hostname to `web`, never directly to `api`.
- **Reads** happen in Server Components that forward the visitor's cookies to the api (`lib/server-api.ts`), never cached: every response depends on the viewer. Each read sits behind `<Suspense>`, as Cache Components requires.
- **Writes** are `fetch` calls from Client Components to the same origin, followed by `router.refresh()`. The api validates everything again; the web holds no business rules.
- Types come from `@w2f/contracts` (Zod); server reads are parsed with the same schemas.
- **UI.** Tailwind CSS 4 with a handful of hand-written components (button, fields, alert, card); no component library. System fonts (no request to font CDNs). WCAG 2.2 AA target: labels on every control, visible focus, `role=alert`/`status` for messages, 44 px touch targets, reduced motion respected; axe checks run in the E2E suite.
- **i18n.** All copy in `src/i18n/pt-BR.ts`, typed, with `Intl` for dates and money. No i18n library until there is a second locale. API error `type`s map to our copy; API problem titles are the fallback.
- **Security headers** from `next.config.ts`: `X-Frame-Options: DENY`, `nosniff`, referrer policy, permissions policy. A Content-Security-Policy with nonces is planned for Phase 5.

**Consequences.** The web image depends on the api's internal URL at build time. Without JavaScript, forms do not work (accepted for now).

**Alternatives.** Server Actions for writes (would need to copy `Set-Cookie` from the api for auth flows); a separate `api.` subdomain (CORS and cross-site cookies); a SPA (worse first load for shared pages).
