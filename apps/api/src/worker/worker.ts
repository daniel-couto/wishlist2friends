import { PgBoss } from 'pg-boss';
import { pino } from 'pino';
import type { Env } from '../config/env.js';

/**
 * Background job runner on Postgres (pg-boss), so no Redis is needed (ADR-0008).
 * Phase 0 registers only a heartbeat schedule to prove the wiring; price refresh and
 * the outbox dispatcher arrive in later phases.
 */
export const HEARTBEAT_QUEUE = 'system.heartbeat';

export async function runWorker(env: Env): Promise<PgBoss> {
  const logger = pino({ level: env.LOG_LEVEL, base: { role: 'worker' } });
  const boss = new PgBoss({ connectionString: env.DATABASE_URL, max: 3 });
  boss.on('error', (error) => logger.error({ err: error }, 'pg-boss error'));

  await boss.start();
  await boss.createQueue(HEARTBEAT_QUEUE);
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

  const stop = async (signal: string) => {
    logger.info({ signal }, 'stopping worker');
    await boss.stop({ graceful: true });
    process.exit(0);
  };
  process.once('SIGTERM', (s) => void stop(s));
  process.once('SIGINT', (s) => void stop(s));
  logger.info('worker started');
  return boss;
}
