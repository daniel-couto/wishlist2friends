import { and, eq, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import {
  mobileRefreshTokens,
  sessions,
  users,
  verifications,
} from '../../identity/infrastructure/identity.schema.js';
import { giftNoteReports, giftNotes } from '../../giving/infrastructure/giving.schema.js';
import { feedback } from '../../feedback/infrastructure/feedback.schema.js';
import { paymentDetailChanges } from '../../pool/infrastructure/pool.schema.js';
import {
  friendInvites,
  friendRequestLinks,
  friendRequests,
} from '../../social/infrastructure/social.schema.js';
import {
  removedReservations,
  wishlistReports,
} from '../../wishlist/infrastructure/wishlist.schema.js';
import type { RetentionCutoffs } from '../domain/retention-policy.js';
import type { PurgeReport, RetentionStore } from '../application/ports/retention-store.js';

/** Cross-module deletes (schema-level dependency only, as in DrizzlePersonalDataSource). */
export class DrizzleRetentionStore implements RetentionStore {
  constructor(private readonly db: Database) {}

  async purge(c: RetentionCutoffs): Promise<PurgeReport> {
    const count = (rows: unknown[]) => rows.length;
    const id = { id: sql<string>`1` };
    return this.db.transaction(async (tx) => ({
      // Sign-ups whose e-mail was never confirmed: the account never worked; drop the address.
      unverifiedAccounts: count(
        await tx
          .delete(users)
          .where(
            and(eq(users.emailVerified, false), lt(users.createdAt, c.unverifiedAccountsBefore)),
          )
          .returning(id),
      ),
      // Expired sessions also take their Android refresh tokens with them (FK cascade).
      sessions: count(
        await tx.delete(sessions).where(lt(sessions.expiresAt, c.expiredBefore)).returning(id),
      ),
      mobileRefreshTokens: count(
        await tx
          .delete(mobileRefreshTokens)
          .where(lt(mobileRefreshTokens.expiresAt, c.expiredBefore))
          .returning(id),
      ),
      verifications: count(
        await tx
          .delete(verifications)
          .where(lt(verifications.expiresAt, c.expiredBefore))
          .returning(id),
      ),
      // Single-use invites: once expired (accepted or not) nothing reads them again.
      friendInvites: count(
        await tx
          .delete(friendInvites)
          .where(lt(friendInvites.expiresAt, c.expiredBefore))
          .returning(id),
      ),
      // Friend request links and requests, answered or not, carry their own limit (ADR-0040).
      friendRequestLinks: count(
        await tx
          .delete(friendRequestLinks)
          .where(lt(friendRequestLinks.expiresAt, c.expiredBefore))
          .returning(id),
      ),
      friendRequests: count(
        await tx
          .delete(friendRequests)
          .where(lt(friendRequests.expiresAt, c.expiredBefore))
          .returning(id),
      ),
      resolvedReports: count(
        await tx
          .delete(wishlistReports)
          .where(
            and(
              isNotNull(wishlistReports.resolvedAt),
              lt(wishlistReports.resolvedAt, c.resolvedReportsBefore),
            ),
          )
          .returning(id),
      ),
      resolvedNoteReports: count(
        await tx
          .delete(giftNoteReports)
          .where(
            and(
              isNotNull(giftNoteReports.resolvedAt),
              lt(giftNoteReports.resolvedAt, c.resolvedReportsBefore),
            ),
          )
          .returning(id),
      ),
      removedReservations: count(
        await tx
          .delete(removedReservations)
          .where(lt(removedReservations.removedAt, c.removedReservationsBefore))
          .returning(id),
      ),
      giftNotes: count(
        await tx
          .delete(giftNotes)
          .where(
            and(
              or(isNull(giftNotes.deliveredAt), isNull(giftNotes.message)),
              lt(giftNotes.updatedAt, c.idleGiftNotesBefore),
            ),
          )
          .returning(id),
      ),
      // Feedback: closed items after a while, anything after the ceiling (ADR-0037).
      feedback: count(
        await tx
          .delete(feedback)
          .where(
            or(
              and(
                inArray(feedback.status, ['done', 'dismissed']),
                lt(feedback.updatedAt, c.closedFeedbackBefore),
              ),
              lt(feedback.createdAt, c.anyFeedbackBefore),
            ),
          )
          .returning(id),
      ),
      // Old Pix history, except each user's newest row (it detects the next key swap).
      pixHistory: count(
        await tx
          .delete(paymentDetailChanges)
          .where(
            and(
              lt(paymentDetailChanges.changedAt, c.pixHistoryBefore),
              sql`${paymentDetailChanges.id} not in (
                select distinct on (user_id) id from payment_detail_changes
                order by user_id, changed_at desc)`,
            ),
          )
          .returning(id),
      ),
    }));
  }
}
