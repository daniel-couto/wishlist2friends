# 0024. Pools ("vaquinhas") with Pix, without payment intermediation

Date: 2026-12-05 · Status: Accepted

**Context.** Prompt §7: the app never receives, holds or transfers money. It shows the owner's own Pix details and a static BR Code. Friends declare what they paid, and the owner confirms it. Fraud mitigations and a legal note are required.

**Decision.**

- **BR Code.** The static Pix BR Code follows the Central Bank's _Manual de Padrões para Iniciação do Pix_ v2.10.0, section 2.6 (read on 2026-12-05; v2.11.0-rc1 is also published).
  - Objects: 00, 26 (GUI `br.gov.bcb.pix` + key), 52 `0000`, 53 `986`, optional 54, 58 `BR`, 59 name (≤ 25), 60 city (≤ 15), 62/05 txid `***`, and 63 CRC16.
  - The CRC is CRC-16/CCITT-FALSE (polynomial 0x1021, initial value 0xFFFF).
  - Names are reduced to plain ASCII, keeping case.
  - Unit tests reproduce the manual's static example **byte for byte**. They also check the CRC of the manual's example with an amount.
  - The QR code is drawn on the server as SVG with `qrcode-generator` 2.0.4 (MIT, no dependencies, error correction M).
  - The code carries no amount. The payer types it in the bank app. [Provável] This keeps one QR per pool and avoids per-payer codes.
- **Pix key.** Supported types are random (recommended in the UI), e-mail, phone (+55), CPF and CNPJ. CPF/CNPJ check digits are validated.
- **Pool rules.**
  - One pool per item, created only when the owner has Pix details. Status is open or closed.
  - A contribution is a declaration (amount, optional message, anonymity flag). The owner confirms or rejects it and can correct the decision. The contributor can withdraw it until it is confirmed.
  - Progress shows **declared** (not rejected) and **confirmed** separately.
- **Privacy.**
  - Friends see totals and their own declarations only.
  - The owner sees every declaration. "Anonymous" hides the name from the owner too. The UI warns that the bank receipt may still show it.
  - Pix details appear only to people who can see the list. Those responses are `private, no-store` and `noindex`.
  - Removing the Pix details takes effect at once and needs no re-authentication.
- **Fraud mitigations** (main risk: a hijacked account swaps the key):
  1. Setting or changing the key requires a sign-in from the last 10 minutes (`reauth_required`; the UI signs out and back in).
  2. Every change or removal e-mails the owner.
  3. When a key replaces a different one (even one removed earlier), contributors see "dados de pagamento alterados recentemente" for 24 h.
  4. The change history keeps only a masked key and a SHA-256 fingerprint.
  5. The contributor sees: "O pagamento vai direto para a conta de {nome}. O Wishlist2Friends não processa nem garante pagamentos."
  6. Lists and pools can be reported and suspended (ADR-0023).
- **Legal note** (not legal advice). [Provável] Money never flows through the app, so it does not act as a payment institution (Lei 12.865/2013, art. 6). This depends on keeping this architecture: no acquirer, gateway or PSP, no balances and no payment confirmation by the app. A lawyer should confirm it before public launch. A CPF, phone or e-mail used as a Pix key is personal data (LGPD). See the data map.

**Consequences.** Declarations are self-reported. The app cannot know whether a payment happened, and the UI says so. A dynamic QR code (per payer, with txid) would need a PSP and is out of scope.
