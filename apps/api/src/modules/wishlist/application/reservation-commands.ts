import { err, ok, type Result } from '@w2f/domain';
import type { Clock } from '../../../shared/kernel/clock.js';
import { notFound, type WishlistError } from './errors.js';
import type {
  ReservationRepository,
  WishlistItemRepository,
  WishlistRepository,
} from './ports/repositories.js';

/** Friend-side write use cases, always addressed through the share link. */
export class ReservationCommands {
  constructor(
    private readonly lists: WishlistRepository,
    private readonly items: WishlistItemRepository,
    private readonly reservations: ReservationRepository,
    private readonly clock: Clock,
  ) {}

  async reserve(
    shareToken: string,
    itemId: string,
    userId: string,
    quantity: number,
  ): Promise<Result<void, WishlistError>> {
    const target = await this.resolve(shareToken, itemId);
    if (!target) return err(notFound);
    const decision = await this.reservations.reserve({
      itemId,
      userId,
      ownerId: target.ownerId,
      quantity,
      now: this.clock.now(),
    });
    return decision.ok ? ok(undefined) : err({ kind: decision.reason });
  }

  async cancel(
    shareToken: string,
    itemId: string,
    userId: string,
  ): Promise<Result<void, WishlistError>> {
    if (!(await this.resolve(shareToken, itemId))) return err(notFound);
    await this.reservations.cancel(itemId, userId);
    return ok(undefined);
  }

  private async resolve(shareToken: string, itemId: string): Promise<{ ownerId: string } | null> {
    const wishlist = await this.lists.findByShareToken(shareToken);
    if (!wishlist?.isViewableByLink(shareToken)) return null;
    const item = await this.items.findById(itemId);
    return item?.wishlistId === wishlist.id ? { ownerId: wishlist.ownerId } : null;
  }
}
