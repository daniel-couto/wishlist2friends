import { err, ok, type Result } from '@w2f/domain';
import { reservedQuantityVisibleToOwner } from '../domain/reservation-policy.js';
import type { WishlistItem } from '../domain/wishlist-item.js';
import type { ListAccess, Wishlist } from '../domain/wishlist.js';
import type { ListAccessResolver } from './list-access.js';
import { notFound, type WishlistError } from './errors.js';
import type {
  CatalogReader,
  FriendshipChecker,
  OfferSummary,
  ReservationRepository,
  UserDirectory,
  WishlistItemRepository,
  WishlistRepository,
} from './ports/repositories.js';

export interface OwnerView {
  wishlist: Wishlist;
  items: { item: WishlistItem; reservedQuantity: number | null; offers: OfferSummary[] }[];
}

export interface SharedView {
  wishlist: Wishlist;
  ownerName: string;
  viewerIsOwner: boolean;
  items: {
    item: WishlistItem;
    reservedQuantity: number;
    myReservedQuantity: number;
    offers: OfferSummary[];
  }[];
}

/** Known offers shown per item (cheapest first). */
const OFFERS_PER_ITEM = 3;

/** Read use cases (CQRS-light: no state changes here). */
export class WishlistQueries {
  constructor(
    private readonly lists: WishlistRepository,
    private readonly items: WishlistItemRepository,
    private readonly reservations: ReservationRepository,
    private readonly users: UserDirectory,
    private readonly catalog: CatalogReader,
    private readonly access: ListAccessResolver,
    private readonly friends: FriendshipChecker,
  ) {}

  private offersOf(items: WishlistItem[]): Promise<Map<string, OfferSummary[]>> {
    const offerIds = items
      .map((i) => i.snapshot().offerId)
      .filter((id): id is string => id !== null);
    return this.catalog.offersForItems(offerIds, OFFERS_PER_ITEM);
  }

  private static offersFor(
    item: WishlistItem,
    offers: Map<string, OfferSummary[]>,
  ): OfferSummary[] {
    const offerId = item.snapshot().offerId;
    return offerId ? (offers.get(offerId) ?? []) : [];
  }

  countItems(wishlistId: string): Promise<number> {
    return this.lists.countItems(wishlistId);
  }

  listMine(ownerId: string): Promise<{ wishlist: Wishlist; itemCount: number }[]> {
    return this.lists.listByOwner(ownerId);
  }

  async getMine(ownerId: string, wishlistId: string): Promise<Result<OwnerView, WishlistError>> {
    const wishlist = await this.lists.findById(wishlistId);
    if (!wishlist?.isOwnedBy(ownerId)) return err(notFound);
    const items = await this.items.listByWishlist(wishlistId);
    const reveal = wishlist.snapshot().revealReservationsToOwner;
    // Only query reservations when the owner opted in, so the secret never even reaches this layer otherwise.
    const totals = reveal
      ? await this.reservations.totalsByItem(items.map((i) => i.id))
      : new Map<string, number>();
    const offers = await this.offersOf(items);
    return ok({
      wishlist,
      items: items.map((item) => ({
        item,
        reservedQuantity: reservedQuantityVisibleToOwner(reveal, totals.get(item.id) ?? 0),
        offers: WishlistQueries.offersFor(item, offers),
      })),
    });
  }

  /**
   * Friend view (share link or friendship). Anonymous viewers see totals (to avoid duplicate gifts);
   * signed-in viewers also see their own reservation. The owner opening their own link sees zeros.
   */
  async getView(
    access: ListAccess,
    viewerId: string | null,
  ): Promise<Result<SharedView, WishlistError>> {
    const wishlist = await this.access.resolve(access);
    if (!wishlist) return err(notFound);
    const viewerIsOwner = viewerId !== null && wishlist.isOwnedBy(viewerId);
    const items = await this.items.listByWishlist(wishlist.id);
    const ids = items.map((i) => i.id);
    const totals = viewerIsOwner
      ? new Map<string, number>()
      : await this.reservations.totalsByItem(ids);
    const mine =
      viewerId && !viewerIsOwner
        ? await this.reservations.byUserForItems(viewerId, ids)
        : new Map<string, number>();
    const offers = await this.offersOf(items);
    return ok({
      wishlist,
      ownerName: (await this.users.displayName(wishlist.ownerId)) ?? '',
      viewerIsOwner,
      items: items.map((item) => ({
        item,
        reservedQuantity: totals.get(item.id) ?? 0,
        myReservedQuantity: mine.get(item.id) ?? 0,
        offers: WishlistQueries.offersFor(item, offers),
      })),
    });
  }

  /** A friend's lists the viewer may open; "not found" when they are not friends. */
  async listFriendLists(
    viewerId: string,
    friendId: string,
  ): Promise<
    Result<{ ownerName: string; lists: { wishlist: Wishlist; itemCount: number }[] }, WishlistError>
  > {
    if (!(await this.friends.areFriends(viewerId, friendId))) return err(notFound);
    return ok({
      ownerName: (await this.users.displayName(friendId)) ?? '',
      lists: await this.lists.listSharedWithFriends(friendId),
    });
  }
}
