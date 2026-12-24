import { err, ok, type Result } from '@w2f/domain';
import type { Clock } from '../../../shared/kernel/clock.js';
import { notFound, type WishlistError } from './errors.js';
import type {
  MyReservation,
  MyReservationsRepository,
  RemovedReservation,
} from './ports/repositories.js';

/**
 * Everything a person reserved, in one place (ADR-0046). Works on the person's own rows, so a
 * reservation can still be dropped after the list was hidden from them.
 */
export class MyReservations {
  constructor(
    private readonly repo: MyReservationsRepository,
    private readonly clock: Clock,
  ) {}

  async list(userId: string): Promise<{ items: MyReservation[]; removed: RemovedReservation[] }> {
    const [items, removed] = await Promise.all([
      this.repo.list(userId),
      this.repo.listRemoved(userId),
    ]);
    return { items, removed };
  }

  async setPurchased(
    userId: string,
    itemId: string,
    purchased: boolean,
  ): Promise<Result<void, WishlistError>> {
    const at = purchased ? this.clock.now() : null;
    return found(await this.repo.setPurchasedAt(userId, itemId, at));
  }

  async cancel(userId: string, itemId: string): Promise<Result<void, WishlistError>> {
    return found(await this.repo.cancel(userId, itemId));
  }

  async dismissRemoved(userId: string, id: string): Promise<Result<void, WishlistError>> {
    return found(await this.repo.dismissRemoved(userId, id));
  }
}

const found = (changed: boolean): Result<void, WishlistError> =>
  changed ? ok(undefined) : err(notFound);
