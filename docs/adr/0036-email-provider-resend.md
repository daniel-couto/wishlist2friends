# ADR-0036: E-mail provider changed from Brevo to Resend

- Status: Accepted
- Date: 2026-12-06
- Supersedes: the Brevo choice in the deploy guide (2026-12-05) and decision 6 of ADR-0034

## Context

The service sends only transactional e-mail (confirmation, password reset, account deletion,
price alerts) through `SmtpMailer`, which accepts any SMTP provider via `SMTP_URL`. Brevo was
chosen on 2026-12-05, but its sign-up requires the sender's postal address, and Dan does not
want to publish his home address. A P.O. box would need an in-person visit to a post office that
offers it. Dan created a Resend account instead.

Facts checked on 2026-12-06 in Resend's own pages:

- Free plan: 3,000 e-mails/month, 100/day, 3 domains, 30-day data retention (resend.com/pricing).
- SMTP: host `smtp.resend.com`, user `resend`, password = an API key; 587 STARTTLS, 465 implicit
  TLS ("Send with SMTP").
- API keys can be `sending_access` ("can only send emails") and restricted to one domain
  (API reference, create API key). The key cannot be viewed again after creation.
- Sending regions: us-east-1, eu-west-1, sa-east-1 (São Paulo), ap-northeast-1, open to all plans;
  changing the region means deleting and re-adding the domain.
- Open and click tracking are disabled by default for all domains ("Open and Click Tracking").
- Turning off storage of message content requires Pro, one month of history and a $50/month
  add-on, on request to support. So on the free plan content is stored [Provável: inferred from
  that page] for the 30-day retention.
- Resend's company is Plus Five Five, Inc.; its privacy policy says data is processed in the
  United States. Its DPA is incorporated into the Terms of Service and covers international
  transfers (resend.com/legal/dpa).
- Default Return-Path is the `send` subdomain, which gets its own MX and SPF records; DKIM is
  `resend._domainkey`. Cloudflare DNS can be filled in automatically (Domain Connect).

## Decision

- Use **Resend over SMTP** (port 587). No code change: only `SMTP_URL` changes. The Resend SDK
  would add a dependency for no gain.
- Region **sa-east-1**. Data still ends up in the US (privacy policy), and the policy says so.
- API key with **Sending access** restricted to `wish2friends.com.br`.
- **Tracking stays off**: no tracking subdomain is ever configured.
- Keep the root domain DNS as it is: null MX, `v=spf1 -all`, DMARC `p=reject`. Resend's SPF lives
  on `send.`, DMARC passes through aligned DKIM (and relaxed SPF alignment). Alignment must stay
  relaxed (no `aspf=s`) and there must be one DMARC record. Steps in the deploy guide § 0.
- The privacy policy, data map and Play Data safety notes name Resend and state that e-mails,
  content included, are kept up to 30 days.
- **E-mails carry the minimum**, since the provider keeps them: no recipient name, no item name
  or price (the price alert only says that an item reached the chosen value and links to the
  list), no Pix key, not even masked. Unit and integration tests assert this.
- The privacy policy names the international transfer (LGPD art. 33) to Resend and Cloudflare.

## Open legal question (launch blocker, with ADR-0029's review)

Since the grace period of Resolução CD/ANPD nº 19/2024 ended (August 2025), a transfer based on
contractual clauses needs the ANPD's standard clauses (or another art. 33 mechanism). Checked on
2026-12-06:

- Resend's DPA (resend.com/legal/dpa) cites only the EU and UK SCCs; it does not mention Brazil,
  the LGPD or the ANPD.
- Cloudflare's LGPD page (cloudflare.com/trust-hub/brazil-lgpd) says its DPA offers "additional
  safeguards" and "comparable protection", but does not mention the ANPD clauses.

So the public policy does **not** claim compliance with Resolução 19: it names the providers,
the country and that their DPAs carry contractual data protection commitments, which is true.
A lawyer must say which art. 33 basis applies (ANPD clauses signed with or offered by each
provider, another mechanism, or a change of provider) before the site opens to the public; the
policy then names that basis.

## Consequences

- Better on tracking than Brevo: one-time links are no longer rewritten through a click
  redirector (ADR-0034 had this as an open consequence).
- Worse on storage: Brevo could be set to keep no previews; Resend keeps content for 30 days on
  the free plan. The links inside expire in at most 24 h and are single-use, and price alerts
  contain item names and prices only. Accepted; revisit if the plan changes.
- 100 e-mails/day caps sign-ups plus alerts per day. Enough for launch among friends; past it,
  Resend Pro or another provider is an `SMTP_URL` change.
- [Chute] A few receivers may distrust a `From` domain with a null MX. The deploy guide's test
  checks delivery; the fallback is Cloudflare Email Routing on the root.
- Lawyer review of the privacy policy (ADR-0029) must include the new text and the open
  question above.
