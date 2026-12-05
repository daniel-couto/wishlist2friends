import type { ReservationDecision } from '../../domain/reservation-policy.js';
import type { WishlistItem } from '../../domain/wishlist-item.js';
import type { Wishlist } from '../../domain/wishlist.js';

export interface WishlistRepository {
  findById(id: string): Promise<Wishlist | null>;
  findByShareToken(token: string): Promise<Wishlist | null>;
  listByOwner(ownerId: string): Promise<{ wishlist: Wishlist; itemCount: number }[]>;
  countItems(wishlistId: string): Promise<number>;
  save(wishlist: Wishlist): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface WishlistItemRepository {
  findById(id: string): Promise<WishlistItem | null>;
  listByWishlist(wishlistId: string): Promise<WishlistItem[]>;
  nextPosition(wishlistId: string): Promise<number>;
  save(item: WishlistItem): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface ReservationRepository {
  totalsByItem(itemIds: readonly string[]): Promise<Map<string, number>>;
  byUserForItems(userId: string, itemIds: readonly string[]): Promise<Map<string, number>>;
  /**
   * Sets the user's reservation on an item to `quantity`, atomically with the capacity check
   * (concurrent friends cannot over-reserve). Uses decideReservation from the domain.
   */
  reserve(input: {
    itemId: string;
    userId: string;
    ownerId: string;
    quantity: number;
    now: Date;
  }): Promise<ReservationDecision>;
  cancel(itemId: string, userId: string): Promise<void>;
  listByUser(userId: string): Promise<{ itemId: string; quantity: number; createdAt: Date }[]>;
}

/** Read-only view of identity data this module needs (display names). */
export interface UserDirectory {
  displayName(userId: string): Promise<string | null>;
}

export const WISHLIST_REPOSITORY = Symbol('WishlistRepository');
export const WISHLIST_ITEM_REPOSITORY = Symbol('WishlistItemRepository');
export const RESERVATION_REPOSITORY = Symbol('ReservationRepository');
export const USER_DIRECTORY = Symbol('UserDirectory');
