import type { Friendships } from '../../social/social.public.js';
import type { FriendshipChecker } from '../application/ports/repositories.js';

export class FriendshipCheckerAdapter implements FriendshipChecker {
  constructor(private readonly friendships: Friendships) {}

  areFriends(a: string, b: string): Promise<boolean> {
    return this.friendships.areFriends(a, b);
  }
}
