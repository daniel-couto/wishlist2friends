import type { Clock } from '../../../shared/kernel/clock.js';
import { brazilianWeek } from '../domain/rotation.js';
import type { FriendWish, FriendWishes } from './ports.js';

/** "Desejo da semana" (ADR-0050): one item from one friend's list, the same from Monday to Sunday. */
export class WeeklyWish {
  constructor(
    private readonly wishes: FriendWishes,
    private readonly clock: Clock,
  ) {}

  of(viewerId: string): Promise<FriendWish | null> {
    return this.wishes.pickOne(viewerId, `${viewerId}:${brazilianWeek(this.clock.now())}`);
  }
}
