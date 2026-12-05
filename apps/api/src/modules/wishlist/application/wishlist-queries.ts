import { err, ok, type Result } from '@w2f/domain';
import { reservedQuantityVisibleToOwner } from '../domain/reservation-policy.js';
import type { WishlistItem } from '../domain/wishlist-item.js';
import type { Wishlist } from '../domain/wishlist.js';
import { notFound, type WishlistError } from './errors.js';
import type {
  ReservationRepository,
  UserDirectory,
  WishlistItemRepository,
  WishlistRepository,
} from './ports/repositories.js';

export interface OwnerView {
  wishlist: Wishlist;
  items: { item: WishlistItem; reservedQuantity: number | null }[];
}

export interface SharedView {
  wishlist: Wishlist;
  ownerName: string;
  viewerIsOwner: boolean;
  items: { item: WishlistItem; reservedQuantity: number; myReservedQuantity: number }[];
}

/** Read use cases (CQRS-light: no state changes here). */
export class WishlistQueries {
  constructor(
    private readonly lists: WishlistRepository,
    private readonly items: WishlistItemRepository,
    private readonly reservations: ReservationRepository,
    private readonly users: UserDirectory,
  ) {}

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
    return ok({
      wishlist,
      items: items.map((item) => ({
        item,
        reservedQuantity: reservedQuantityVisibleToOwner(reveal, totals.get(item.id) ?? 0),
      })),
    });
  }

  /**
   * Friend view through the share link. Anonymous viewers see totals (to avoid duplicate gifts);
   * signed-in viewers also see their own reservation. The owner opening their own link sees zeros.
   */
  async getShared(
    shareToken: string,
    viewerId: string | null,
  ): Promise<Result<SharedView, WishlistError>> {
    const wishlist = await this.lists.findByShareToken(shareToken);
    if (!wishlist?.isViewableByLink(shareToken)) return err(notFound);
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
    return ok({
      wishlist,
      ownerName: (await this.users.displayName(wishlist.ownerId)) ?? '',
      viewerIsOwner,
      items: items.map((item) => ({
        item,
        reservedQuantity: totals.get(item.id) ?? 0,
        myReservedQuantity: mine.get(item.id) ?? 0,
      })),
    });
  }
}
