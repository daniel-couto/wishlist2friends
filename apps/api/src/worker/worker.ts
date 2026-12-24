import { NestFactory } from '@nestjs/core';
import { PgBoss } from 'pg-boss';
import { pino } from 'pino';
import { AppModule } from '../app.module.js';
import type { Env } from '../config/env.js';
import {
  PRICE_DROPPED,
  RefreshOfferPrices,
  type PriceDroppedEvent,
} from '../modules/catalog/catalog.public.js';
import { GiftNotices } from '../modules/giving/giving.public.js';
import { PurgeExpiredData } from '../modules/privacy/privacy.public.js';
import { PriceAlerts } from '../modules/wishlist/wishlist.public.js';
import { DATABASE, type Database } from '../shared/db/database.js';
import { pruneOutbox, relayOutbox } from '../shared/outbox/outbox-relay.js';

/**
 * Background jobs on Postgres (pg-boss), so no Redis is needed (ADR-0008). The worker boots the
 * same Nest modules as the api (without HTTP) to reuse the use cases and their adapters.
 */
export const HEARTBEAT_QUEUE = 'system.heartbeat';
export const OUTBOX_QUEUE = 'system.outbox-relay';
export const REFRESH_PRICES_QUEUE = 'catalog.refresh-prices';
export const WEEKLY_WISH_QUEUE = 'giving.weekly-wish';
export const PURGE_EXPIRED_QUEUE = 'privacy.purge-expired';

/** Offers re-checked per run; with a run every 10 minutes that is up to 4,320 checks a day. */
const OFFERS_PER_RUN = 30;

export async function runWorker(env: Env): Promise<PgBoss> {
  const logger = pino({ level: env.LOG_LEVEL, base: { role: 'worker' } });
  const app = await NestFactory.createApplicationContext(AppModule.forRoot(env), {
    bufferLogs: true,
  });
  const db = app.get<Database>(DATABASE);
  const refresh = app.get(RefreshOfferPrices);
  const alerts = app.get(PriceAlerts);
  const giftNotices = app.get(GiftNotices);
  const purge = app.get(PurgeExpiredData);

  const boss = new PgBoss({ connectionString: env.DATABASE_URL, max: 3 });
  boss.on('error', (error) => logger.error({ err: error }, 'pg-boss error'));
  await boss.start();
  for (const q of [
    HEARTBEAT_QUEUE,
    OUTBOX_QUEUE,
    REFRESH_PRICES_QUEUE,
    PURGE_EXPIRED_QUEUE,
    WEEKLY_WISH_QUEUE,
    PRICE_DROPPED,
  ]) {
    await boss.createQueue(q);
  }

  await boss.schedule(HEARTBEAT_QUEUE, '*/5 * * * *');
  await boss.work(HEARTBEAT_QUEUE, async (jobs) => {
    logger.info({ queue: HEARTBEAT_QUEUE, count: jobs.length }, 'heartbeat');
    // Reaching this line proves the worker, pg-boss and Postgres are all working.
    if (env.HEALTHCHECK_PING_URL) {
      try {
        await fetch(env.HEALTHCHECK_PING_URL, { signal: AbortSignal.timeout(10_000) });
      } catch (error) {
        logger.warn({ err: error }, 'heartbeat ping failed');
      }
    }
  });

  await boss.schedule(OUTBOX_QUEUE, '* * * * *');
  await boss.work(OUTBOX_QUEUE, async () => {
    const publisher = {
      publish: async (type: string, eventId: string, payload: unknown) => {
        // singletonKey = event id: a redelivered event is not queued twice while pending.
        await boss.send(type, { eventId, payload }, { singletonKey: eventId });
      },
    };
    const relayed = await relayOutbox(db, publisher, () => new Date());
    if (relayed > 0) logger.info({ relayed }, 'outbox relayed');
    await pruneOutbox(db, new Date(Date.now() - 7 * 86_400_000));
  });

  await boss.schedule(REFRESH_PRICES_QUEUE, '*/10 * * * *');
  await boss.work(REFRESH_PRICES_QUEUE, async () => {
    const report = await refresh.execute(OFFERS_PER_RUN);
    // Job metrics (prompt §2): success/failure per store domain, as structured log fields.
    logger.info({ job: REFRESH_PRICES_QUEUE, ...report }, 'price refresh');
  });

  // Data minimization (ADR-0034): delete what is past its retention limit, daily at 03:17 UTC.
  await boss.schedule(PURGE_EXPIRED_QUEUE, '17 3 * * *');
  await boss.work(PURGE_EXPIRED_QUEUE, async () => {
    const deleted = await purge.execute();
    logger.info({ job: PURGE_EXPIRED_QUEUE, deleted }, 'expired data purged');
  });

  // "Desejo da semana" (ADR-0050): Fridays at 13:00 UTC, 10:00 in Brasília.
  await boss.schedule(WEEKLY_WISH_QUEUE, '0 13 * * 5');
  await boss.work(WEEKLY_WISH_QUEUE, async () => {
    const sent = await giftNotices.weeklyWishes();
    logger.info({ job: WEEKLY_WISH_QUEUE, sent }, 'weekly wishes');
  });

  await boss.work<{ eventId: string; payload: PriceDroppedEvent['payload'] }>(
    PRICE_DROPPED,
    async (jobs) => {
      for (const job of jobs) {
        const sent = await alerts.handle(job.data.payload);
        const friends = await giftNotices.priceDropped(job.data.payload.productId);
        logger.info({ eventId: job.data.eventId, sent, friends }, 'price alerts');
      }
    },
  );

  const stop = async (signal: string) => {
    logger.info({ signal }, 'stopping worker');
    await boss.stop({ graceful: true });
    await app.close();
    process.exit(0);
  };
  process.once('SIGTERM', (s) => void stop(s));
  process.once('SIGINT', (s) => void stop(s));
  logger.info('worker started');
  return boss;
}
