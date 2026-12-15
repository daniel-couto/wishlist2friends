import { Module } from '@nestjs/common';
import { DATABASE, type Database } from '../../shared/db/database.js';
import { CLOCK, ID_GENERATOR, type Clock, type IdGenerator } from '../../shared/kernel/clock.js';
import { FeedbackInbox } from './application/feedback-inbox.js';
import { FEEDBACK_REPOSITORY, type FeedbackRepository } from './application/ports.js';
import { DrizzleFeedbackRepository } from './infrastructure/drizzle-feedback.repository.js';
import { FeedbackAdminController } from './interface/http/feedback-admin.controller.js';
import { FeedbackController } from './interface/http/feedback.controller.js';

@Module({
  controllers: [FeedbackController, FeedbackAdminController],
  providers: [
    {
      provide: FEEDBACK_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleFeedbackRepository(db),
    },
    {
      provide: FeedbackInbox,
      inject: [FEEDBACK_REPOSITORY, CLOCK, ID_GENERATOR],
      useFactory: (r: FeedbackRepository, c: Clock, ids: IdGenerator) =>
        new FeedbackInbox(r, c, ids),
    },
  ],
})
export class FeedbackModule {}
