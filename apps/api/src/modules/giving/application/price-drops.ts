import type { Clock } from '../../../shared/kernel/clock.js';
import type { FriendWishes, PriceDropWish } from './ports.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** Smaller changes are noise, not a reason to buy. */
const MIN_DROP = 0.05;

export function priceDropWindow(now: Date) {
  return { since: new Date(now.getTime() - WEEK_MS), minDrop: MIN_DROP };
}

/** "Baixaram de preço" (ADR-0048): friends' items that cost less than a week ago. */
export class PriceDrops {
  constructor(
    private readonly wishes: FriendWishes,
    private readonly clock: Clock,
  ) {}

  forFriendsOf(viewerId: string): Promise<PriceDropWish[]> {
    return this.wishes.priceDrops({
      ...priceDropWindow(this.clock.now()),
      viewerId,
      perFriend: 3,
      limit: 10,
    });
  }
}
