import { and, eq, or } from 'drizzle-orm';
import { friendRequests } from './social.schema.js';

/** Requests between two people, whoever asked: once they are friends, neither means anything. */
export const betweenPair = ([a, b]: readonly [string, string]) =>
  or(
    and(eq(friendRequests.recipientId, a), eq(friendRequests.requesterId, b)),
    and(eq(friendRequests.recipientId, b), eq(friendRequests.requesterId, a)),
  );
