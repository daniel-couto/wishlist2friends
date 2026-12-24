import { and, eq, or, sql } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { friendBlocks } from './social.schema.js';

export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * Makes blocking and becoming friends take turns for the same two people until the transaction
 * ends, so a friendship can never appear next to a block. Take it before locking request rows.
 */
export async function lockPair(tx: Transaction, [a, b]: readonly [string, string]): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${a}:${b}`}, 0))`);
}

/** Who blocked whom between two people; empty when nobody did. */
export function blocksBetween(tx: Transaction, [a, b]: readonly [string, string]) {
  return tx
    .select({ blockerId: friendBlocks.blockerId })
    .from(friendBlocks)
    .where(
      or(
        and(eq(friendBlocks.blockerId, a), eq(friendBlocks.blockedId, b)),
        and(eq(friendBlocks.blockerId, b), eq(friendBlocks.blockedId, a)),
      ),
    );
}
