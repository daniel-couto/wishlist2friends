import { err, ok, type Result } from '@w2f/domain';
import type { Clock } from '../../../shared/kernel/clock.js';
import type { BlockedPerson, FriendBlockRepository } from './ports.js';

export type FriendBlockError = { readonly kind: 'not_found' };

/** Blocking a friend or someone who asked to be one (ADR-0052). The other person is not told. */
export class FriendBlocks {
  constructor(
    private readonly blocks: FriendBlockRepository,
    private readonly clock: Clock,
  ) {}

  async blockFriend(userId: string, friendId: string): Promise<Result<null, FriendBlockError>> {
    return (await this.blocks.blockFriend(userId, friendId, this.clock.now()))
      ? ok(null)
      : err({ kind: 'not_found' });
  }

  async blockRequester(userId: string, requestId: string): Promise<Result<null, FriendBlockError>> {
    return (await this.blocks.blockRequester(userId, requestId, this.clock.now()))
      ? ok(null)
      : err({ kind: 'not_found' });
  }

  unblock(userId: string, blockedId: string): Promise<void> {
    return this.blocks.unblock(userId, blockedId);
  }

  list(userId: string): Promise<BlockedPerson[]> {
    return this.blocks.list(userId);
  }
}
