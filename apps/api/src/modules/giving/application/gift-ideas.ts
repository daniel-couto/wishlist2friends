import type { Clock } from '../../../shared/kernel/clock.js';
import { brazilianDay } from '../domain/rotation.js';
import type { FriendWish, FriendWishes } from './ports.js';

const PER_FRIEND = 5;
const LIMIT = 40;

/** "Mimos até R$ X" (ADR-0047): what friends want, within what the person wants to spend. */
export class GiftIdeas {
  constructor(
    private readonly wishes: FriendWishes,
    private readonly clock: Clock,
  ) {}

  underBudget(viewerId: string, maxCents: number): Promise<FriendWish[]> {
    return this.wishes.underBudget({
      viewerId,
      maxCents,
      seed: `${viewerId}:${brazilianDay(this.clock.now())}`,
      perFriend: PER_FRIEND,
      limit: LIMIT,
    });
  }
}
