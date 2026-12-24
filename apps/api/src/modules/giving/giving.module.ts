import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { DATABASE, type Database } from '../../shared/db/database.js';
import { CLOCK, type Clock } from '../../shared/kernel/clock.js';
import { MAILER, type Mailer } from '../../shared/mail/mailer.js';
import { GiftIdeas } from './application/gift-ideas.js';
import { GiftNotes } from './application/gift-notes.js';
import { GiftNotices } from './application/gift-notices.js';
import {
  FRIEND_WISHES,
  GIFT_NOTES,
  GIFT_NOTICES,
  type FriendWishes,
  type GiftNoteRepository,
  type GiftNoticeRepository,
} from './application/ports.js';
import { PriceDrops } from './application/price-drops.js';
import { WeeklyWish } from './application/weekly-wish.js';
import { DrizzleFriendWishes } from './infrastructure/drizzle-friend-wishes.js';
import { DrizzleGiftNotes } from './infrastructure/drizzle-gift-notes.js';
import { DrizzleGiftNotices } from './infrastructure/drizzle-gift-notices.js';
import {
  GiftNoteReportsAdminController,
  GiftNotesController,
} from './interface/http/gift-notes.controller.js';
import { GivingController } from './interface/http/giving.controller.js';

@Module({
  controllers: [GivingController, GiftNotesController, GiftNoteReportsAdminController],
  providers: [
    {
      provide: GIFT_NOTES,
      inject: [DATABASE],
      useFactory: (db: Database): GiftNoteRepository => new DrizzleGiftNotes(db),
    },
    {
      provide: GiftNotes,
      inject: [GIFT_NOTES, CLOCK],
      useFactory: (n: GiftNoteRepository, c: Clock) => new GiftNotes(n, c),
    },
    {
      provide: FRIEND_WISHES,
      inject: [DATABASE],
      useFactory: (db: Database): FriendWishes => new DrizzleFriendWishes(db),
    },
    {
      provide: GiftIdeas,
      inject: [FRIEND_WISHES, CLOCK],
      useFactory: (w: FriendWishes, c: Clock) => new GiftIdeas(w, c),
    },
    {
      provide: PriceDrops,
      inject: [FRIEND_WISHES, CLOCK],
      useFactory: (w: FriendWishes, c: Clock) => new PriceDrops(w, c),
    },
    {
      provide: WeeklyWish,
      inject: [FRIEND_WISHES, CLOCK],
      useFactory: (w: FriendWishes, c: Clock) => new WeeklyWish(w, c),
    },
    {
      provide: GIFT_NOTICES,
      inject: [DATABASE],
      useFactory: (db: Database): GiftNoticeRepository => new DrizzleGiftNotices(db),
    },
    {
      provide: GiftNotices,
      inject: [GIFT_NOTICES, FRIEND_WISHES, WeeklyWish, MAILER, CLOCK, ENV],
      useFactory: (
        n: GiftNoticeRepository,
        w: FriendWishes,
        ww: WeeklyWish,
        m: Mailer,
        c: Clock,
        env: Env,
      ) => new GiftNotices(n, w, ww, m, c, env.PUBLIC_BASE_URL),
    },
  ],
})
export class GivingModule {}
