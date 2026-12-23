# ADR-0040: Reusable links that ask for friendship

- Status: Accepted (user-facing texts pending lawyer review)
- Date: 2026-12-22

## Context

Invites are single-use (ADR-0023), so inviting a group means one link per person. Multi-use
invites were rejected there because a leaked link would keep adding strangers, and friends see
the Pix key of each other's pools (ADR-0035). Dan proposed a link that many people can use, but
only to _ask_: whoever created it approves each person, after a notice telling them to confirm
with the friend that it was really them who clicked.

## Decision

- **The link grants nothing.** Opening `/pedido/<token>` signed in lets a person send a request. The
  friendship exists only after the link's owner approves it.
- **One link per person, valid for 30 days.** Creating another replaces it; it can be turned off at
  any time. Requests already received stay. The token is stored as is, like a list's share token,
  so the owner can copy the same link again. It is redacted from logs.
- **Approving takes two steps.** "Aprovar" first shows the notice (ask the person, through a contact
  you already had, whether they made the request; check the e-mail), then "Já confirmei, aprovar".
  The app cannot verify that the conversation happened.
- **Who sees what.** The owner sees the requester's name, confirmed e-mail and date; the requester
  is told so before sending. The requester sees only the owner's name: the link is meant for
  groups, so it must not spread the owner's e-mail. The page therefore asks the requester to check
  whose link it is.
- **Declining is silent and sticks.** The requester keeps seeing "Pedido enviado" and cannot ask
  again until the request expires. To undo a mistaken refusal, the owner sends a single-use
  invite. The data export does not disclose the refusal either.
- **Limits.** 50 requests waiting per person (checked under a row lock), 20 requests sent and 20 links
  created per person per day (in-memory). Requests expire 30 days after being sent. Expired links
  and requests stop working at once and are deleted by the daily purge (ADR-0034).
- **Single-use invites stay** for inviting one person directly, without the approval step.
- **No e-mail per request.** The menu shows how many requests are waiting. A leaked link would
  otherwise also be a way to flood the owner's inbox.

## Consequences

- Someone who impersonates a friend can still be approved by an owner who skips the check.
- An owner who does not open the app may miss requests until they expire.
- Privacy policy and data map list the new data. Migration 0011 only adds tables.
- On Android the owner manages the link and the requests in the app (ADR-0042); the link itself
  opens on the website.

## Alternatives

- A multi-use invite without approval: rejected, for the reason in ADR-0023.
- Showing the owner's e-mail (masked or not) to people who open the link: rejected, because the link
  may circulate far beyond the people the owner knows.
