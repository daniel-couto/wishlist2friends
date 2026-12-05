import { asc, inArray, isNull, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { outbox } from './outbox.schema.js';

export interface EventPublisher {
  /** Must be idempotent on `eventId` (the relay is at-least-once). */
  publish(type: string, eventId: string, payload: unknown): Promise<void>;
}

/**
 * Moves committed outbox rows to the job queue (ADR-0015). Rows are locked with SKIP LOCKED so
 * two workers never relay the same batch; a crash after publishing and before marking only
 * causes a redelivery, which handlers tolerate.
 */
export async function relayOutbox(
  db: Database,
  publisher: EventPublisher,
  now: () => Date,
  batchSize = 50,
): Promise<number> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(outbox)
      .where(isNull(outbox.publishedAt))
      .orderBy(asc(outbox.occurredAt))
      .limit(batchSize)
      .for('update', { skipLocked: true });
    for (const row of rows) await publisher.publish(row.type, row.id, row.payload);
    if (rows.length > 0) {
      await tx
        .update(outbox)
        .set({ publishedAt: now() })
        .where(
          inArray(
            outbox.id,
            rows.map((r) => r.id),
          ),
        );
    }
    return rows.length;
  });
}

/** Published rows are only an audit trail; keep a week of them. */
export async function pruneOutbox(db: Database, olderThan: Date): Promise<void> {
  await db.delete(outbox).where(sql`${outbox.publishedAt} < ${olderThan}`);
}
