import type { ListAccessResolver } from '../../wishlist/wishlist.public.js';
import type { ListAccess, ListGate } from '../application/ports.js';

export class WishlistGate implements ListGate {
  constructor(private readonly resolver: ListAccessResolver) {}

  async viewable(access: ListAccess): Promise<{ wishlistId: string; ownerId: string } | null> {
    const wishlist = await this.resolver.resolve(access);
    return wishlist ? { wishlistId: wishlist.id, ownerId: wishlist.ownerId } : null;
  }

  ownsList(ownerId: string, wishlistId: string): Promise<boolean> {
    return this.resolver.ownsList(ownerId, wishlistId);
  }

  ownsItem(ownerId: string, wishlistId: string, itemId: string): Promise<boolean> {
    return this.resolver.ownsItem(ownerId, wishlistId, itemId);
  }

  areFriends(a: string, b: string): Promise<boolean> {
    return this.resolver.areFriends(a, b);
  }
}
