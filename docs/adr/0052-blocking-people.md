# ADR-0052: Blocking a person

- Status: Accepted (texts pending lawyer review)
- Date: 2026-12-24

## Context

Google Play's policy on user-generated content (Help answer 9876937) asks apps where people interact to let them
block other people. Until now, "blocking" meant ending the friendship (ADR-0044), which did not stop the same
person from asking again through a friend request link (ADR-0040).

## Decision

- **Who can be blocked**: a current friend, or who sent a request that is waiting for an answer. Any other id
  answers 404, so nobody can use the endpoint to find out whether an account exists.
- **What a block does**: it ends the friendship and declines the request. While it lasts, neither can become
  the other's friend. Everything shared with friends already depends on the friendship (lists, gift notes not
  delivered yet, ideas, store suggestions), so it closes with it.
- **The blocked person is not told.** Their request reads "requested", exactly like a declined one: it is stored
  already declined and never shown. A single-use invite from who blocked them answers 404. The personal data
  export of a blocked person says nothing about it either.
- **Who blocked is told** when trying to befriend the person again: `you_blocked`, unblock first.
- **Unblocking** does not bring the friendship back, and forgets what the person asked meanwhile, so they can
  ask again.
- **One lock per pair of people** (`pg_advisory_xact_lock`) makes blocking, accepting an invite, approving and
  asking take turns, so a friendship can never appear next to a block.
- Same feature on the website and in the app, in "Amigos".

## Consequences

- **A list shared by link stays open to whoever has the link**, the blocked person included: the link works
  without an account, so a block could not be enforced. The confirmation says so. Replacing the link closes it.
- Notes already delivered stay with the recipient, who can erase or report them (ADR-0051).
- The content rating questionnaire in the Play Console asks whether users can block each other: the answer
  becomes "yes".
