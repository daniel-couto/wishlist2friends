import { and, eq, inArray, or } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { feedback } from '../../feedback/infrastructure/feedback.schema.js';
import {
  giftNoteReports,
  giftNotes,
  giftNotices,
} from '../../giving/infrastructure/giving.schema.js';
import { accounts, sessions, users } from '../../identity/infrastructure/identity.schema.js';
import {
  paymentDetailChanges,
  paymentDetails,
  poolContributions,
  pools,
  safetyBriefingAcceptances,
} from '../../pool/infrastructure/pool.schema.js';
import {
  friendBlocks,
  friendRequests,
  friendships,
} from '../../social/infrastructure/social.schema.js';
import {
  removedReservations,
  reservations,
  wishlistItems,
  storeSuggestions,
  wishlistReports,
  wishlists,
} from '../../wishlist/infrastructure/wishlist.schema.js';
import type {
  PersonalData,
  PersonalDataSource,
} from '../application/ports/personal-data-source.js';

/** Reads across modules' tables (schema-level dependency only, see ADR-0005). Never exports secrets or tokens. */
export class DrizzlePersonalDataSource implements PersonalDataSource {
  constructor(private readonly db: Database) {}

  async collect(userId: string): Promise<PersonalData | null> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return null;

    const accountRows = await this.db
      .select({ provider: accounts.providerId, createdAt: accounts.createdAt })
      .from(accounts)
      .where(eq(accounts.userId, userId));
    const sessionRows = await this.db
      .select({
        createdAt: sessions.createdAt,
        expiresAt: sessions.expiresAt,
        ipAddress: sessions.ipAddress,
        userAgent: sessions.userAgent,
      })
      .from(sessions)
      .where(eq(sessions.userId, userId));
    const lists = await this.db.select().from(wishlists).where(eq(wishlists.ownerId, userId));
    const items = lists.length
      ? await this.db
          .select()
          .from(wishlistItems)
          .where(
            inArray(
              wishlistItems.wishlistId,
              lists.map((l) => l.id),
            ),
          )
      : [];
    const made = await this.db
      .select({
        wishlistTitle: wishlists.title,
        itemTitle: wishlistItems.title,
        quantity: reservations.quantity,
        purchasedAt: reservations.purchasedAt,
        createdAt: reservations.createdAt,
      })
      .from(reservations)
      .innerJoin(wishlistItems, eq(wishlistItems.id, reservations.itemId))
      .innerJoin(wishlists, eq(wishlists.id, wishlistItems.wishlistId))
      .where(eq(reservations.userId, userId));

    const removedRows = await this.db
      .select({
        itemTitle: removedReservations.itemTitle,
        purchased: removedReservations.purchased,
        removedAt: removedReservations.removedAt,
      })
      .from(removedReservations)
      .where(eq(removedReservations.userId, userId));

    const friendRows = await this.db
      .select({ name: users.name, since: friendships.createdAt })
      .from(friendships)
      .innerJoin(
        users,
        or(
          and(eq(friendships.userA, userId), eq(users.id, friendships.userB)),
          and(eq(friendships.userB, userId), eq(users.id, friendships.userA)),
        ),
      );
    // Whether a request was declined is not disclosed, here or in the app (ADR-0040).
    const requestRows = await this.db
      .select({
        to: users.name,
        createdAt: friendRequests.createdAt,
        expiresAt: friendRequests.expiresAt,
      })
      .from(friendRequests)
      .innerJoin(users, eq(users.id, friendRequests.recipientId))
      .where(eq(friendRequests.requesterId, userId));
    // Only the person's own blocks: someone who was blocked is not told (ADR-0052).
    const blockRows = await this.db
      .select({ name: users.name, blockedAt: friendBlocks.createdAt })
      .from(friendBlocks)
      .innerJoin(users, eq(users.id, friendBlocks.blockedId))
      .where(eq(friendBlocks.blockerId, userId));
    const [details] = await this.db
      .select({
        keyType: paymentDetails.keyType,
        key: paymentDetails.key,
        beneficiaryName: paymentDetails.beneficiaryName,
        city: paymentDetails.city,
        updatedAt: paymentDetails.updatedAt,
      })
      .from(paymentDetails)
      .where(eq(paymentDetails.userId, userId));
    const changes = await this.db
      .select({
        changedAt: paymentDetailChanges.changedAt,
        action: paymentDetailChanges.action,
        keyType: paymentDetailChanges.keyType,
        maskedKey: paymentDetailChanges.maskedKey,
      })
      .from(paymentDetailChanges)
      .where(eq(paymentDetailChanges.userId, userId));
    const owned = await this.db
      .select({
        id: pools.id,
        itemTitle: wishlistItems.title,
        targetCents: pools.targetCents,
        status: pools.status,
      })
      .from(pools)
      .innerJoin(wishlistItems, eq(wishlistItems.id, pools.itemId))
      .where(eq(pools.ownerId, userId));
    const received = owned.length
      ? await this.db
          .select({
            poolId: poolContributions.poolId,
            amountCents: poolContributions.amountCents,
            message: poolContributions.message,
            status: poolContributions.status,
            declaredAt: poolContributions.declaredAt,
          })
          .from(poolContributions)
          .where(
            inArray(
              poolContributions.poolId,
              owned.map((p) => p.id),
            ),
          )
      : [];
    const contributed = await this.db
      .select({
        itemTitle: wishlistItems.title,
        amountCents: poolContributions.amountCents,
        message: poolContributions.message,
        anonymous: poolContributions.anonymous,
        status: poolContributions.status,
        declaredAt: poolContributions.declaredAt,
      })
      .from(poolContributions)
      .innerJoin(pools, eq(pools.id, poolContributions.poolId))
      .innerJoin(wishlistItems, eq(wishlistItems.id, pools.itemId))
      .where(eq(poolContributions.contributorId, userId));
    const reports = await this.db
      .select({
        wishlistTitle: wishlists.title,
        reason: wishlistReports.reason,
        createdAt: wishlistReports.createdAt,
      })
      .from(wishlistReports)
      .innerJoin(wishlists, eq(wishlists.id, wishlistReports.wishlistId))
      .where(eq(wishlistReports.reporterId, userId));
    const suggestionRows = await this.db
      .select({
        itemTitle: wishlistItems.title,
        url: storeSuggestions.url,
        priceCents: storeSuggestions.priceCents,
        createdAt: storeSuggestions.createdAt,
      })
      .from(storeSuggestions)
      .innerJoin(wishlistItems, eq(wishlistItems.id, storeSuggestions.itemId))
      .where(eq(storeSuggestions.suggestedBy, userId));
    const feedbackRows = await this.db
      .select({
        kind: feedback.kind,
        message: feedback.message,
        page: feedback.page,
        platform: feedback.platform,
        allowContact: feedback.allowContact,
        status: feedback.status,
        createdAt: feedback.createdAt,
      })
      .from(feedback)
      .where(eq(feedback.userId, userId));
    const [notices] = await this.db
      .select({
        priceDrops: giftNotices.priceDrops,
        priceDropSentAt: giftNotices.priceDropSentAt,
        weeklyWish: giftNotices.weeklyWish,
        weeklyWishSentAt: giftNotices.weeklyWishSentAt,
      })
      .from(giftNotices)
      .where(eq(giftNotices.userId, userId));
    const notesWritten = await this.db
      .select({
        itemTitle: giftNotes.itemTitle,
        message: giftNotes.message,
        createdAt: giftNotes.createdAt,
        deliveredAt: giftNotes.deliveredAt,
      })
      .from(giftNotes)
      .where(eq(giftNotes.fromUserId, userId));
    const notesReceived = await this.db
      .select({
        from: users.name,
        itemTitle: giftNotes.itemTitle,
        message: giftNotes.message,
        deliveredAt: giftNotes.deliveredAt,
      })
      .from(giftNotes)
      .innerJoin(users, eq(users.id, giftNotes.fromUserId))
      .where(eq(giftNotes.toUserId, userId));
    const noteReports = await this.db
      .select({
        message: giftNoteReports.message,
        reason: giftNoteReports.reason,
        details: giftNoteReports.details,
        createdAt: giftNoteReports.createdAt,
      })
      .from(giftNoteReports)
      .where(eq(giftNoteReports.reporterId, userId));
    const briefings = await this.db
      .select({
        role: safetyBriefingAcceptances.role,
        version: safetyBriefingAcceptances.version,
        acceptedAt: safetyBriefingAcceptances.acceptedAt,
      })
      .from(safetyBriefingAcceptances)
      .where(eq(safetyBriefingAcceptances.userId, userId));

    return {
      profile: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
      },
      signInMethods: accountRows,
      sessions: sessionRows,
      wishlists: lists.map((l) => ({
        id: l.id,
        title: l.title,
        description: l.description,
        visibility: l.visibility,
        createdAt: l.createdAt,
        items: items
          .filter((i) => i.wishlistId === l.id)
          .map(({ wishlistId: _w, ...rest }) => rest),
      })),
      reservationsMade: made,
      reservationsRemovedByOwner: removedRows,
      friends: friendRows,
      friendRequestsSent: requestRows,
      peopleBlocked: blockRows,
      paymentDetails: details ?? null,
      paymentDetailChanges: changes,
      poolsOwned: owned.map(({ id, ...p }) => ({
        ...p,
        contributions: received.filter((c) => c.poolId === id).map(({ poolId: _p, ...c }) => c),
      })),
      contributionsMade: contributed,
      reportsMade: reports,
      storeSuggestionsMade: suggestionRows,
      feedbackSent: feedbackRows,
      giftNotices: notices ?? null,
      giftNotesWritten: notesWritten,
      giftNotesReceived: notesReceived.flatMap(({ message, deliveredAt, ...n }) =>
        message !== null && deliveredAt !== null ? [{ ...n, message, deliveredAt }] : [],
      ),
      giftNoteReportsMade: noteReports,
      safetyBriefingsAccepted: briefings,
    };
  }
}
