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

  /**
   * One wish that depends only on `seed` and on what is open. Draws the friend first and then the item, so
   * a long list has the same chance as a short one.
   */
  pickOne(viewerId: string, seed: string): Promise<FriendWish | null>;
}
export const FRIEND_WISHES = Symbol('FriendWishes');

export interface NoticePreferences {
  priceDrops: boolean;
  weeklyWish: boolean;
}

export type NoticeKind = keyof NoticePreferences;

export interface NoticeReader {
  userId: string;
  email: string;
  lastSentAt: Date | null;
}

export interface GiftNoticeRepository {
  preferences(userId: string): Promise<NoticePreferences>;
  save(userId: string, preferences: NoticePreferences): Promise<void>;
  /** People with the notice on, not written to since `quietSince`, with a friend who wants this product. */
  priceDropReaders(productId: string, quietSince: Date): Promise<NoticeReader[]>;
  weeklyWishReaders(quietSince: Date): Promise<NoticeReader[]>;
  /** Marks the person as written to; false when another run did it first or the notice was turned off. */
  claim(kind: NoticeKind, userId: string, now: Date, quietSince: Date): Promise<boolean>;
  release(kind: NoticeKind, userId: string, previous: Date | null): Promise<void>;
}
export const GIFT_NOTICES = Symbol('GiftNoticeRepository');

export interface WrittenNote {
  id: string;
  /** null after the owner deleted the item. */
  itemId: string | null;
  itemTitle: string;
  toName: string;
  /** null after delivery: from then on the note belongs to the recipient. */
  message: string | null;
  deliveredAt: Date | null;
}

export interface ReceivedNote {
  id: string;
  itemTitle: string;
  fromName: string;
  message: string;
  deliveredAt: Date;
}

export interface NoteBox {
  written: WrittenNote[];
  /** Delivered notes only. */
  received: ReceivedNote[];
}

export interface NewNote {
  itemId: string;
  itemTitle: string;
  fromUserId: string;
  toUserId: string;
  message: string;
  at: Date;
}

export type NoteReportReason = 'fraud' | 'offensive' | 'spam' | 'other';

export interface NewNoteReport {
  reason: NoteReportReason;
  details: string | null;
  at: Date;
}

export interface OpenNoteReport {
  id: string;
  authorId: string;
  authorName: string;
  /** The text as it was when reported. */
  message: string;
  reason: NoteReportReason;
  details: string | null;
  createdAt: Date;
}

export interface GiftNoteRepository {
  box(userId: string): Promise<NoteBox>;
  /** The item and its owner, if the user reserved it from a friend's list they can still see. */
  reservedFromFriend(
    userId: string,
    itemId: string,
  ): Promise<{ toUserId: string; itemTitle: string } | null>;
  /** Creates or changes the note; false when it was already delivered. */
  save(note: NewNote): Promise<boolean>;
  deliver(
    userId: string,
    noteId: string,
    at: Date,
  ): Promise<'delivered' | 'not_friends' | 'not_found'>;
  remove(userId: string, noteId: string): Promise<boolean>;
  /** Reports a note this user received; false when there is no such text to report. */
  report(userId: string, noteId: string, report: NewNoteReport): Promise<boolean>;
  openReports(limit: number): Promise<OpenNoteReport[]>;
  /** False when there is no such open report. */
  resolveReport(reportId: string, at: Date): Promise<boolean>;
}
export const GIFT_NOTES = Symbol('GiftNoteRepository');
