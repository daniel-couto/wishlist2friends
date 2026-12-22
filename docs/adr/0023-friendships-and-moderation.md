# 0023. Friendships, friend access and moderation

Date: 2026-12-05 · Status: Accepted

**Context.** Prompt §1.7 asks for friendship by invite link. Prompt §7 asks for reports of abusive lists or pools and for a way to suspend them. Prompt §8 asks for rate limits on invitations and for IDOR-safe access.

**Decision.**

- **Invites are single-use links, valid for 7 days.** The database stores only the SHA-256 of the 128-bit token. Accepting twice by the same person is a no-op. Another person gets `invite_used`. Each user can create 20 invites per day (in-memory limiter, like the other api limits).
- **Friendship is symmetric**: one row with `user_a < user_b` (a check constraint). Either person can remove it, and both lose access at once.
- **Visibility.** `friends` lists are visible to accepted friends. `link` lists are visible to friends and to anyone with the link (the wider audience includes friends). `private` lists are visible to the owner only.
- **Access check.** One class, `ListAccessResolver` in the wishlist module, decides access for both paths:
  - the share token (`/v1/shared/:token/...`);
  - friendship (`/v1/friend-wishlists/:id/...`).

  Reservations, pools and reports all go through it. "No access" is answered as 404, never 403, so a private list looks the same as a missing one.

- **Module dependencies stay one-way.** Wishlist depends on `social.public.ts` (`Friendships.areFriends`). Pool depends on `wishlist.public.ts` (`ListAccessResolver`). Social depends on neither.
- **Reports.** Anyone who can see a list (by link or as a friend) can report it, but not its owner. Each user can send 10 reports per day. A report stores a reason, optional details and the reporter id; the reporter id is set to null if that account is deleted.
- **Suspension.** The maintainer lists open reports and suspends or restores a list (`ADMIN_TOKEN` endpoints). Suspending resolves the list's open reports.
  - A suspended list, and its pools, disappear from the link and from friends.
  - The owner still sees the list, with a notice.

**Consequences.** The maintainer moderates through the API (curl) until an admin screen exists. The limiters reset when the process restarts, which is acceptable on one server.

**Alternatives.** Friend requests by e-mail search were rejected: they enable user enumeration (prompt §8) and need e-mail delivery. Multi-use invite links were rejected: a leaked link would keep adding strangers. (ADR-0040 later added a multi-use link that only asks; the owner approves each person.)
