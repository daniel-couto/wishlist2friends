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
import { PurgeExpiredData } from '../modules/privacy/privacy.public.js';
import { PriceAlerts } from '../modules/wishlist/wishlist.public.js';
import { DATABASE, type Database } from '../shared/db/database.js';
import { pruneOutbox, relayOutbox } from '../shared/outbox/outbox-relay.js';

/** Offers re-checked per tick; with a tick every 10 minutes that is up to 4,320 checks a day. */
const OFFERS_PER_TICK = 30;
/** Price-drop events handled per tick; the rest stay queued for the next one. */
const ALERTS_PER_TICK = 200;

/**
 * One pass of every background job, then exit (ADR-0036). Used where no process can stay on all
 * the time: a Cloudflare Cron Trigger starts a container with ROLE=tick every 10 minutes. It does
 * what the long-running worker (worker.ts) does on its schedules, in the same order of effects:
 * relay the outbox into pg-boss, deliver price alerts, refresh prices, and purge once a day.
 */
export async function runTick(env: Env, now: Date = new Date()): Promise<void> {
  const logger = pino({ level: env.LOG_LEVEL, base: { role: 'tick' } });
  const app = await NestFactory.createApplicationContext(AppModule.forRoot(env), {
    bufferLogs: true,
  });
  const boss = new PgBoss({ connectionString: env.DATABASE_URL, max: 2 });
  boss.on('error', (error) => logger.error({ err: error }, 'pg-boss error'));
  let failed = false;
  try {
    await boss.start();
    await boss.createQueue(PRICE_DROPPED);
    const db = app.get<Database>(DATABASE);

    const publisher = {
      publish: async (type: string, eventId: string, payload: unknown) => {
        await boss.send(type, { eventId, payload }, { singletonKey: eventId });
      },
    };
    const relayed = await relayOutbox(db, publisher, () => now);
    await pruneOutbox(db, new Date(now.getTime() - 7 * 86_400_000));
    if (relayed > 0) logger.info({ relayed }, 'outbox relayed');

    const alerts = app.get(PriceAlerts);
    const jobs = await boss.fetch<{ eventId: string; payload: PriceDroppedEvent['payload'] }>(
      PRICE_DROPPED,
      { batchSize: ALERTS_PER_TICK },
    );
    for (const job of jobs) {
      try {
        const sent = await alerts.handle(job.data.payload);
        await boss.complete(PRICE_DROPPED, job.id);
        logger.info({ eventId: job.data.eventId, sent }, 'price alerts');
      } catch (error) {
        failed = true;
        await boss.fail(PRICE_DROPPED, job.id, { message: String(error) });
        logger.error({ err: error, eventId: job.data.eventId }, 'price alert failed');
      }
    }

    const report = await app.get(RefreshOfferPrices).execute(OFFERS_PER_TICK);
    logger.info({ job: 'catalog.refresh-prices', ...report }, 'price refresh');

    // Data minimization (ADR-0034): once a day, on the tick that starts between 03:10 and 03:19 UTC.
    if (now.getUTCHours() === 3 && now.getUTCMinutes() >= 10 && now.getUTCMinutes() < 20) {
      const deleted = await app.get(PurgeExpiredData).execute();
      logger.info({ job: 'privacy.purge-expired', deleted }, 'expired data purged');
    }

    if (env.HEALTHCHECK_PING_URL && !failed) {
      await fetch(env.HEALTHCHECK_PING_URL, { signal: AbortSignal.timeout(10_000) }).catch(
        (error: unknown) => logger.warn({ err: error }, 'heartbeat ping failed'),
      );
    }
  } finally {
    await boss.stop({ graceful: true }).catch(() => undefined);
    await app.close();
  }
  if (failed) process.exitCode = 1;
}
