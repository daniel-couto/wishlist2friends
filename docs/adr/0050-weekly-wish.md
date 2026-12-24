# ADR-0050: "Desejo da semana"

- Status: Accepted (texts pending lawyer review)
- Date: 2026-12-24

## Context

Someone who opens the app without a gift in mind may not want to browse lists. Dan approved showing one
friend's wish a week, as a gentle reminder that a gift needs no occasion.

## Decision

- **One item at the top of `/presentear`** (`GET /v1/weekly-wish`), the same from Monday to Sunday in
  Brazil. The choice is computed from the person, the week and what is open; nothing is stored. If the item
  is reserved or removed, the next one takes its place.
- **The friend is drawn first, then the item**, so someone with a long list does not appear more often.
  The page never says who has received less.
- **The e-mail is off by default**, turned on in Conta, and goes out on Fridays at 10:00 (Brasília) to
  people who have a wish to see. It has no names or items (ADR-0036) and uses the same marks as the price
  notice (ADR-0048), so running the job twice sends nothing new.

## Consequences

- Adding a friend or items can change the wish in the middle of the week.
- All weekly e-mails leave at once. The e-mail provider's free plan has a daily limit: when the number of
  people with this notice on gets close to it, spread the sending over the week.
