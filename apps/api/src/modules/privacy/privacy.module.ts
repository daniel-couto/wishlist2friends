import { Module } from '@nestjs/common';
import { DATABASE, type Database } from '../../shared/db/database.js';
import { CLOCK, type Clock } from '../../shared/kernel/clock.js';
import { ExportMyData } from './application/export-my-data.js';
import { PurgeExpiredData } from './application/purge-expired-data.js';
import {
  PERSONAL_DATA_SOURCE,
  type PersonalDataSource,
} from './application/ports/personal-data-source.js';
import { RETENTION_STORE, type RetentionStore } from './application/ports/retention-store.js';
import { DrizzlePersonalDataSource } from './infrastructure/drizzle-personal-data-source.js';
import { DrizzleRetentionStore } from './infrastructure/drizzle-retention-store.js';
import { MeController } from './interface/http/me.controller.js';

/**
 * LGPD rights: access/portability (export). Deletion is handled by identity + FK cascades.
 * Retention: PurgeExpiredData deletes data past its limit, run daily by the worker (ADR-0034).
 */
@Module({
  controllers: [MeController],
  providers: [
    {
      provide: PERSONAL_DATA_SOURCE,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzlePersonalDataSource(db),
    },
    {
      provide: ExportMyData,
      inject: [PERSONAL_DATA_SOURCE, CLOCK],
      useFactory: (s: PersonalDataSource, c: Clock) => new ExportMyData(s, c),
    },
    {
      provide: RETENTION_STORE,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleRetentionStore(db),
    },
    {
      provide: PurgeExpiredData,
      inject: [RETENTION_STORE, CLOCK],
      useFactory: (s: RetentionStore, c: Clock) => new PurgeExpiredData(s, c),
    },
  ],
})
export class PrivacyModule {}
