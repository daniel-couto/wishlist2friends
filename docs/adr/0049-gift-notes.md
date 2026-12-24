# ADR-0049: The "porque sim" note, shown only after delivery

- Status: Accepted (texts pending lawyer review)
- Date: 2026-12-24

## Context

Dan asked for a note that goes with a gift given for no special reason. Reservations are secret (the owner
never learns who reserved what), so the note cannot appear before the gift does.

## Decision

- **Written with a reservation**, up to 300 characters, by a confirmed friend who can see the list. People
  who only have the share link cannot write: a note from a stranger is a door for harassment and scams.
- **Hidden until the giver says "Já entreguei"**, after a confirmation. Only then does the owner see the
  text and who gave, in Minhas listas. Before that, no answer to the owner says a note exists: not the API,
  not the data export, not an e-mail.
- **Friendship is checked again on delivery.** Ending it works as a block.
- **No links** in the text, which is also never rendered as a link.
- **The note survives the deletion of the item**, because owners delete items when plans change or when the
  gift arrives. The title is copied into the note for that.
- **Cancelling the reservation deletes the undelivered note**, in the same transaction. This is the one
  place where the wishlist module writes to a table of the giving module.
- **The recipient can erase the text.** The row stays without it, so the same gift cannot carry another
  note. Undelivered and erased notes are purged after 365 days.
- **No reply, count or reminder to give back.**

## Consequences

- If the giver never says it was delivered, the owner never sees the note.
- Notes are private messages between two people. There is no moderation beyond erasing and ending the
  friendship; reports still go through the contact e-mail.
- The Android app does not show notes yet.
