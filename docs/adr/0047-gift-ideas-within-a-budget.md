# ADR-0047: "Mimos até R$ X", and the giving module

- Status: Accepted (texts pending lawyer review)
- Date: 2026-12-24

## Context

Dan wants the app to encourage giving without a birthday or a holiday. A gift with no occasion tends to be
small, so the first idea is to show what friends want within an amount the person picks. He also approved
the limits: no ranking, no counting gifts, no pressure to give back.

## Decision

- **`GET /v1/gift-ideas?maxCents=`** and `/presentear` list items from friends' lists. The access rule is the
  one of the friend view: accepted friendship, list not private and not suspended.
- **Out of the results**: items fully reserved, items the person already reserved, items without a price
  in reais.
- **The price is the cheapest offer in stock** of the same product (ADR-0020), with a link to that store. If
  there is none, the price on the owner's item, labelled with its date or as typed by the owner.
- **The order is shuffled once a day per person**, with at most 5 items per friend and 40 in all. The page
  does not say who gave or received more, or which friend has gone without a gift.
- **A new `giving` module** holds these reads. It joins the tables of other modules directly (allowed by
  ADR-0005) because the result is one query; writes keep going through the modules that own the data.
- **The budget is not stored.** It is only in the page address.

## Consequences

- With few friends or few priced items, the page can be empty. The text then points to the friends' lists.
- The access rule now also exists in SQL. Integration tests cover private lists, strangers and ended
  friendships.
- The Android app does not have the page yet.
