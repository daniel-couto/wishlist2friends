/** An item on a friend's list that the viewer could give: visible to them and not fully reserved. */
export interface FriendWish {
  itemId: string;
  wishlistId: string;
  friendName: string;
  listTitle: string;
  title: string;
  note: string | null;
  imageUrl: string | null;
  desiredQuantity: number;
  reservedQuantity: number;
  price: WishPrice | null;
}

/** The cheapest price we know, with the store it belongs to. */
export interface WishPrice {
  cents: number;
  currency: string;
  /** null when the owner typed the price of an item without a store link. */
  url: string | null;
  storeDomain: string | null;
  /** When we read it on the store page; null for a price typed by the owner. */
  checkedAt: Date | null;
}

export interface PriceDropWish extends FriendWish {
  /** The cheapest price a week before. */
  fromCents: number;
  /** The viewer reserved it and has not bought it yet. */
  mine: boolean;
}

export interface FriendWishes {
  /**
   * Wishes of the viewer's friends that cost at most `maxCents` in reais, in an order that depends only on
   * `seed`. `perFriend` keeps someone with a long list from taking the whole page.
   */
  underBudget(input: {
    viewerId: string;
    maxCents: number;
    seed: string;
    perFriend: number;
    limit: number;
  }): Promise<FriendWish[]>;

  /**
   * Wishes that now cost at least `minDrop` (a fraction) less than at `since`, comparing the cheapest price of
   * the product at both moments, biggest drop first. Includes what the viewer reserved and has not bought.
   */
  priceDrops(input: {
    viewerId: string;
    since: Date;
    minDrop: number;
    /** Only this product. */
    productId?: string;
    perFriend: number;
    limit: number;
  }): Promise<PriceDropWish[]>;
}
export const FRIEND_WISHES = Symbol('FriendWishes');

export interface NoticePreferences {
  priceDrops: boolean;
}

export interface GiftNoticeRepository {
  preferences(userId: string): Promise<NoticePreferences>;
  save(userId: string, preferences: NoticePreferences): Promise<void>;
  /** People with the notice on, not written to since `quietSince`, with a friend who wants this product. */
  priceDropReaders(
    productId: string,
    quietSince: Date,
  ): Promise<{ userId: string; email: string; lastSentAt: Date | null }[]>;
  /** Marks the person as written to; false when another run did it first or the notice was turned off. */
  claimPriceDrop(userId: string, now: Date, quietSince: Date): Promise<boolean>;
  releasePriceDrop(userId: string, previous: Date | null): Promise<void>;
}
export const GIFT_NOTICES = Symbol('GiftNoticeRepository');
