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
}
export const FRIEND_WISHES = Symbol('FriendWishes');
