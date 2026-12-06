import type { ListAccess, Wishlist } from '../domain/wishlist.js';
import type {
  FriendshipChecker,
  WishlistItemRepository,
  WishlistRepository,
} from './ports/repositories.js';

/**
 * The single place that decides whether a non-owner may see a list (link or friendship).
 * Callers answer "not found" when it returns null, so a hidden list is indistinguishable from
 * a missing one (IDOR hardening, prompt §8). Also used by the pool module (wishlist.public.ts).
 */
export class ListAccessResolver {
  constructor(
    private readonly lists: WishlistRepository,
    private readonly items: WishlistItemRepository,
    private readonly friends: FriendshipChecker,
  ) {}

  async resolve(access: ListAccess): Promise<Wishlist | null> {
    if (access.kind === 'link') {
      const wishlist = await this.lists.findByShareToken(access.token);
      return wishlist?.isViewableByLink(access.token) ? wishlist : null;
    }
    const wishlist = await this.lists.findById(access.wishlistId);
    if (!wishlist) return null;
    // The owner may preview the friend view of their own list (it hides reservations from them).
    if (wishlist.isOwnedBy(access.viewerId)) return wishlist.suspended ? null : wishlist;
    const isFriend = await this.friends.areFriends(access.viewerId, wishlist.ownerId);
    return wishlist.isViewableByFriend(isFriend) ? wishlist : null;
  }

  /** The list and owner behind an item the viewer may see, or null. */
  async resolveItem(
    access: ListAccess,
    itemId: string,
  ): Promise<{ wishlistId: string; ownerId: string } | null> {
    const wishlist = await this.resolve(access);
    if (!wishlist) return null;
    const item = await this.items.findById(itemId);
    return item?.wishlistId === wishlist.id
      ? { wishlistId: wishlist.id, ownerId: wishlist.ownerId }
      : null;
  }

  /** True when `ownerId` owns the list and the item belongs to it. */
  async ownsItem(ownerId: string, wishlistId: string, itemId: string): Promise<boolean> {
    const wishlist = await this.lists.findById(wishlistId);
    if (!wishlist?.isOwnedBy(ownerId)) return false;
    const item = await this.items.findById(itemId);
    return item?.wishlistId === wishlistId;
  }

  /** Confirmed friendship, for features that need more than a share link (pools, ADR-0034). */
  areFriends(a: string, b: string): Promise<boolean> {
    return this.friends.areFriends(a, b);
  }

  async ownsList(ownerId: string, wishlistId: string): Promise<boolean> {
    return (await this.lists.findById(wishlistId))?.isOwnedBy(ownerId) ?? false;
  }
}
