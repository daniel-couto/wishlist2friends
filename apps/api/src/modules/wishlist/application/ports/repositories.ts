import type { ReservationDecision } from '../../domain/reservation-policy.js';
import type { StoreSuggestion } from '../../domain/store-suggestion.js';
import type { WishlistItem } from '../../domain/wishlist-item.js';
import type { Wishlist } from '../../domain/wishlist.js';

export interface WishlistRepository {
  findById(id: string): Promise<Wishlist | null>;
  findByShareToken(token: string): Promise<Wishlist | null>;
  listByOwner(ownerId: string): Promise<{ wishlist: Wishlist; itemCount: number }[]>;
  /** The owner's lists a friend may open (visibility friends or link, not suspended). */
  listSharedWithFriends(ownerId: string): Promise<{ wishlist: Wishlist; itemCount: number }[]>;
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
}

/** How the person can open the list of something they reserved; null once they lost access to it. */
export type ReservedListAccess =
  | { readonly kind: 'friend'; readonly wishlistId: string }
  | { readonly kind: 'link'; readonly token: string };

export interface MyReservation {
  item: WishlistItem;
  ownerName: string;
  listTitle: string;
  access: ReservedListAccess | null;
  quantity: number;
  purchasedAt: Date | null;
  reservedAt: Date;
}

export interface RemovedReservation {
  id: string;
  ownerName: string;
  itemTitle: string;
  purchased: boolean;
  removedAt: Date;
}

/** A person's own reservations across every list. Writes return false when there is no such row. */
export interface MyReservationsRepository {
  list(userId: string): Promise<MyReservation[]>;
  listRemoved(userId: string): Promise<RemovedReservation[]>;
  setPurchasedAt(userId: string, itemId: string, at: Date | null): Promise<boolean>;
  cancel(userId: string, itemId: string): Promise<boolean>;
  dismissRemoved(userId: string, id: string): Promise<boolean>;
}
export const MY_RESERVATIONS_REPOSITORY = Symbol('MyReservationsRepository');

/** Read-only view of identity data this module needs (display names). */
export interface UserDirectory {
  displayName(userId: string): Promise<string | null>;
}

export const WISHLIST_REPOSITORY = Symbol('WishlistRepository');
export const WISHLIST_ITEM_REPOSITORY = Symbol('WishlistItemRepository');
export const RESERVATION_REPOSITORY = Symbol('ReservationRepository');
export const USER_DIRECTORY = Symbol('UserDirectory');

/**
 * Ties an item's store link to the global catalog (implemented by the catalog module).
 * Best effort: returns null when the catalog is unavailable; the item is saved either way.
 */
export interface CatalogLinker {
  link(input: {
    url: string;
    storeDomain: string;
    title: string;
    brand: string | null;
    gtin: string | null;
    mpn: string | null;
    imageUrl: string | null;
    /** Only prices read from the store page count as observations of the offer. */
    observed: {
      priceCents: number;
      currency: string;
      source: 'store_api' | 'json_ld' | 'open_graph' | 'html_meta';
    } | null;
    confirmedProductId: string | null;
  }): Promise<{ offerId: string; method: string; confidence: number } | null>;
}

export interface OfferSummary {
  offerId: string;
  storeDomain: string;
  url: string;
  priceCents: number | null;
  currency: string | null;
  availability: 'in_stock' | 'out_of_stock' | 'preorder' | 'unknown';
  monitored: boolean;
  lastCheckedAt: Date | null;
}

/** Read model over the catalog: known offers of the product behind each item's offer. */
export interface CatalogReader {
  /** For each given offer id: offers of the same product, cheapest first (max `perItem`). */
  offersForItems(
    offerIds: readonly string[],
    perItem: number,
  ): Promise<Map<string, OfferSummary[]>>;
}

/** Items whose alert may fire for a drop on any offer of `productId`. */
export interface PriceAlertCandidates {
  forProduct(productId: string): Promise<{ item: WishlistItem; ownerId: string }[]>;
}

export interface UserContact {
  contact(userId: string): Promise<{ name: string; email: string } | null>;
}

export const CATALOG_LINKER = Symbol('CatalogLinker');
export const CATALOG_READER = Symbol('CatalogReader');
export const PRICE_ALERT_CANDIDATES = Symbol('PriceAlertCandidates');
export const USER_CONTACT = Symbol('UserContact');

/** Friendship lookups (implemented by the social module). */
export interface FriendshipChecker {
  areFriends(a: string, b: string): Promise<boolean>;
}
export const FRIENDSHIP_CHECKER = Symbol('FriendshipChecker');

export type ReportReason = 'fraud' | 'offensive' | 'spam' | 'other';

export interface OpenReport {
  id: string;
  wishlistId: string;
  wishlistTitle: string;
  reason: ReportReason;
  details: string | null;
  createdAt: Date;
  wishlistSuspended: boolean;
  /** Present when the report is about one suggested store link (ADR-0038). */
  storeSuggestion: { id: string; url: string; host: string } | null;
}

export interface ReportRepository {
  add(report: {
    id: string;
    wishlistId: string;
    storeSuggestionId?: string | null;
    reporterId: string;
    reason: ReportReason;
    details: string | null;
    createdAt: Date;
  }): Promise<void>;
  listOpen(limit: number): Promise<OpenReport[]>;
  resolveForWishlist(wishlistId: string, now: Date): Promise<void>;
  /** Closes one report without acting on it; false when there is no such open report. */
  resolve(reportId: string, now: Date): Promise<boolean>;
}
export const REPORT_REPOSITORY = Symbol('ReportRepository');

/** A suggestion with the name of who suggested it, for display. */
export interface StoreSuggestionWithAuthor extends StoreSuggestion {
  suggestedByName: string;
}

export interface StoreSuggestionRepository {
  listByWishlist(wishlistId: string): Promise<StoreSuggestionWithAuthor[]>;
  listByItem(itemId: string): Promise<StoreSuggestion[]>;
  findById(id: string): Promise<StoreSuggestion | null>;
  /** Throws DuplicateSuggestionError when the item already has this exact link. */
  add(suggestion: StoreSuggestion): Promise<void>;
  delete(id: string): Promise<void>;
}
export const STORE_SUGGESTION_REPOSITORY = Symbol('StoreSuggestionRepository');

export class DuplicateSuggestionError extends Error {
  constructor() {
    super('duplicate store suggestion');
  }
}
