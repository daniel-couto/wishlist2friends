import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { ENV, type Env } from '../config/env.js';
import { CLOCK, ID_GENERATOR, type Clock, type IdGenerator } from './kernel/clock.js';
import { DATABASE, PG_POOL, createDatabase, createPool } from './db/database.js';

/** Cross-cutting singletons: config, database, clock and id generation. */
@Global()
@Module({})
export class CoreModule implements OnApplicationShutdown {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  static forRoot(env: Env) {
    return {
      module: CoreModule,
      providers: [
        { provide: ENV, useValue: env },
        { provide: PG_POOL, useFactory: () => createPool(env.DATABASE_URL) },
        { provide: DATABASE, inject: [PG_POOL], useFactory: createDatabase },
        { provide: CLOCK, useValue: { now: () => new Date() } satisfies Clock },
        { provide: ID_GENERATOR, useValue: { next: () => randomUUID() } satisfies IdGenerator },
      ],
      exports: [ENV, PG_POOL, DATABASE, CLOCK, ID_GENERATOR],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
