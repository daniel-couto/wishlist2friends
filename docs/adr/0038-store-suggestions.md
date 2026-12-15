# ADR-0038: "Outras lojas": friends suggest other places to buy an item

- Status: Accepted (user-facing texts pending lawyer review)
- Date: 2026-12-15

## Context

Friends often find the same gift in another shop, or cheaper. Dan wants a place under each item
for that, without turning it into a comment thread and without the app scraping or comparing
prices on its own. The risk is fraud: a link that looks like a known store, posted by a fake
"friend", is a classic way to steal money. The catalog (ADR-0020) already shows offers the app
reads itself; this is different: it is what people say, and the app must present it as such.

## Decision

- **Shape.** A suggestion is a link, an optional price in BRL typed by the person, who suggested it
  and when ("visto em"). No free text. Nothing is fetched from the link: no preview, no scraping, no
  automatic price. Table `store_suggestions` (migration 0010).
- **Who.** Only the list owner and the owner's confirmed friends see or send suggestions, through
  the owner's list, the friend's list or the share link (signed in and a friend). A share link
  alone shows nothing: the same rule as Pix details (ADR-0035), because a forwarded link reaches
  people the owner does not know. Others get `403 friends_only`.
- **The owner sees everything and filters.** The owner sees every suggestion with its author and
  can remove any of them (Dan, 2026-12-15). Authors can take back their own. Nobody else removes.
- **Links are shown so that fakes stand out.** Only `http`/`https` to a named host; refused: user
  or password in the URL (`loja.com.br@golpe.xyz`), IP addresses, hosts without a dot. The host is
  shown in bold, from the WHATWG parser, so look-alike Unicode names appear as `xn--…`. Opening a
  link goes through a "você vai sair do Wish2Friends" dialog with the host, who suggested it and
  what to check. Links carry `rel="noopener noreferrer nofollow ugc"`.
- **Limits.** 3 suggestions per person per item, 10 per item, 20 a day per person (in-memory, like
  the other limits); the same URL twice on an item is refused.
- **Reports reuse the list report flow** (prompt §7): `wishlist_reports.store_suggestion_id`
  points at the link, the same reasons and the same 10-a-day limit apply. The maintainer sees it in
  `GET /v1/admin/reports` and either removes the link (`DELETE /v1/admin/store-suggestions/{id}`,
  its reports go with it) or closes the report (`POST /v1/admin/reports/{id}/resolve`, new and
  usable for list reports too).
- **Responsibility notice as guidance.** The section and the exit dialog tell people that nobody
  checks these links and that they should check the address, the seller and the price themselves.
  The terms (§ 4) state the fact that user-suggested links are not checked. Neither text tries to
  shift legal liability; that stays with the pending legal review.
- **Friend invites show the inviter's e-mail.** Display names are free text, so a scammer can use
  a friend's name. The invite page now shows the inviter's confirmed e-mail and asks the invitee
  to check it before accepting. Only signed-in people holding the single-use link see it, and only
  while it can be accepted (`inviterEmail` is null once used, expired or own). The invite creation
  text says so.

- **Pool safety briefing, version 2026-12-15** (Dan, same day). Friends planning a surprise do
  it outside the app (no chat here); pay only the Pix shown on the owner's pool and distrust a
  Pix sent by anyone else, even a friend "collecting the money"; a WhatsApp message is not proof
  of identity, since accounts get cloned (prefer a call or meeting); friends check among
  themselves that an account is really the person's. The new version makes everyone see the
  briefing again before the next risky step.

## Consequences

- Privacy policy, terms and the data map list the new data and who sees it; the policy date moved
  to 2026-12-15.
- Data export includes `storeSuggestionsMade`; account deletion removes the person's suggestions.
- When the owner or the author removes a reported link, its reports go too, so the maintainer may
  miss a pattern. Acceptable at this size; revisit with an admin screen for reports.
- Android shows no "Outras lojas" yet (web only); the generated client gets the new endpoints.
