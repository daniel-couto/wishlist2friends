import { err, ok, type Result } from '@w2f/domain';
import type { Clock } from '../../../shared/kernel/clock.js';
import type { ListAccess } from '../domain/wishlist.js';
import { notFound, type WishlistError } from './errors.js';
import type { ListAccessResolver } from './list-access.js';
import type { ReservationRepository } from './ports/repositories.js';

/** Friend-side write use cases, through the share link or friendship. */
export class ReservationCommands {
  constructor(
    private readonly access: ListAccessResolver,
    private readonly reservations: ReservationRepository,
    private readonly clock: Clock,
  ) {}

  async reserve(
    access: ListAccess,
    itemId: string,
    userId: string,
    quantity: number,
  ): Promise<Result<void, WishlistError>> {
    const target = await this.access.resolveItem(access, itemId);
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
    access: ListAccess,
    itemId: string,
    userId: string,
  ): Promise<Result<void, WishlistError>> {
    if (!(await this.access.resolveItem(access, itemId))) return err(notFound);
    await this.reservations.cancel(itemId, userId);
    return ok(undefined);
  }
}
