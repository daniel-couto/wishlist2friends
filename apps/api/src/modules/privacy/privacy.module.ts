import { Module } from '@nestjs/common';
import { DATABASE, type Database } from '../../shared/db/database.js';
import { CLOCK, type Clock } from '../../shared/kernel/clock.js';
import { ExportMyData } from './application/export-my-data.js';
import {
  PERSONAL_DATA_SOURCE,
  type PersonalDataSource,
} from './application/ports/personal-data-source.js';
import { DrizzlePersonalDataSource } from './infrastructure/drizzle-personal-data-source.js';
import { MeController } from './interface/http/me.controller.js';

/** LGPD rights: access/portability (export). Deletion is handled by identity + FK cascades. */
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
  ],
})
export class PrivacyModule {}
