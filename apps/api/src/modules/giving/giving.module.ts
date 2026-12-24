import { Module } from '@nestjs/common';
import { DATABASE, type Database } from '../../shared/db/database.js';
import { CLOCK, type Clock } from '../../shared/kernel/clock.js';
import { GiftIdeas } from './application/gift-ideas.js';
import { FRIEND_WISHES, type FriendWishes } from './application/ports.js';
import { DrizzleFriendWishes } from './infrastructure/drizzle-friend-wishes.js';
import { GivingController } from './interface/http/giving.controller.js';

@Module({
  controllers: [GivingController],
  providers: [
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
  ],
})
export class GivingModule {}
