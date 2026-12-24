# ADR-0046: "Minhas reservas"

- Status: Accepted (user-facing texts pending lawyer review)
- Date: 2026-12-24

## Context

A person who reserved gifts had to reopen each friend's list to remember them. If the owner deleted
the item, the reservation vanished with it (foreign key cascade) and nobody was told, even if the
gift was already bought. Dan approved a page with everything the person reserved and an "already
bought" mark. It opens a set of features about giving without an occasion; none of them may rank
people, count gifts or ask for something in return.

## Decision

- **`GET /v1/reservations`** and `/presentear/reservas` list the person's own reservations.
- **"Já comprei"** is `reservations.purchased_at`. Only the person who marked it sees it: not the owner,
  and not other friends, who still see just "already reserved".
- **Deleting an item or a list writes a notice** in `removed_reservations`, in the same transaction, for
  each person who had reserved something. The notice keeps the title, so the person knows what to do with
  a gift already bought. It lasts until dismissed, or 30 days.
- **Access rules do not change.** When the list becomes private, is suspended, or the friendship ends,
  the page shows only the owner's name and a way to give up. Deleting an item then creates no notice.
- **Giving up needs no access to the list** (`DELETE /v1/reservations/{itemId}`), otherwise a hidden item
  would stay reserved forever.
- **The owner is not told, before deleting, that the item was reserved.** That would spoil the surprise.

## Consequences

- An owner who deletes an item lets the person who reserved it know. The privacy policy says so.
- No e-mail is sent; the person finds out when they open the page.
- The Android app does not have the page yet.
- Migration 0013 adds a nullable column and a table.
