import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { DATABASE, type Database } from '../../shared/db/database.js';
import { CLOCK, ID_GENERATOR, type Clock, type IdGenerator } from '../../shared/kernel/clock.js';
import { MAILER, type Mailer } from '../../shared/mail/mailer.js';
import { WishlistModule } from '../wishlist/wishlist.module.js';
import { ListAccessResolver } from '../wishlist/wishlist.public.js';
import { PaymentDetailsService } from './application/payment-details.js';
import { Pools } from './application/pools.js';
import { SafetyBriefings } from './application/safety-briefings.js';
import {
  LIST_GATE,
  PAYMENT_DETAILS_REPOSITORY,
  PEOPLE,
  POOL_REPOSITORY,
  SAFETY_BRIEFING_REPOSITORY,
  type ListGate,
  type PaymentDetailsRepository,
  type People,
  type PoolRepository,
  type SafetyBriefingRepository,
} from './application/ports.js';
import {
  DrizzlePaymentDetailsRepository,
  DrizzlePeople,
  DrizzlePoolRepository,
  DrizzleSafetyBriefingRepository,
  sha256Fingerprinter,
} from './infrastructure/drizzle-pool.repositories.js';
import { WishlistGate } from './infrastructure/wishlist-gate.js';
import { PaymentDetailsController } from './interface/http/payment-details.controller.js';
import { FriendPoolsController, OwnerPoolsController } from './interface/http/pools.controller.js';
import { SafetyBriefingsController } from './interface/http/safety-briefings.controller.js';

@Module({
  imports: [WishlistModule],
  controllers: [
    PaymentDetailsController,
    OwnerPoolsController,
    FriendPoolsController,
    SafetyBriefingsController,
  ],
  providers: [
    {
      provide: PAYMENT_DETAILS_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzlePaymentDetailsRepository(db),
    },
    {
      provide: POOL_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzlePoolRepository(db),
    },
    {
      provide: SAFETY_BRIEFING_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleSafetyBriefingRepository(db),
    },
    {
      provide: SafetyBriefings,
      inject: [SAFETY_BRIEFING_REPOSITORY, CLOCK],
      useFactory: (r: SafetyBriefingRepository, c: Clock) => new SafetyBriefings(r, c),
    },
    { provide: PEOPLE, inject: [DATABASE], useFactory: (db: Database) => new DrizzlePeople(db) },
    {
      provide: LIST_GATE,
      inject: [ListAccessResolver],
      useFactory: (r: ListAccessResolver): ListGate => new WishlistGate(r),
    },
    {
      provide: PaymentDetailsService,
      inject: [PAYMENT_DETAILS_REPOSITORY, PEOPLE, MAILER, CLOCK, ENV],
      useFactory: (r: PaymentDetailsRepository, p: People, m: Mailer, c: Clock, env: Env) =>
        new PaymentDetailsService(r, p, m, sha256Fingerprinter, c, env.PUBLIC_BASE_URL),
    },
    {
      provide: Pools,
      inject: [
        POOL_REPOSITORY,
        PAYMENT_DETAILS_REPOSITORY,
        LIST_GATE,
        PEOPLE,
        SafetyBriefings,
        CLOCK,
        ID_GENERATOR,
      ],
      useFactory: (
        pools: PoolRepository,
        payments: PaymentDetailsRepository,
        gate: ListGate,
        people: People,
        briefings: SafetyBriefings,
        c: Clock,
        ids: IdGenerator,
      ) => new Pools(pools, payments, gate, people, briefings, c, ids),
    },
  ],
})
export class PoolModule {}
