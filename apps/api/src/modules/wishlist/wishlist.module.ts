import { Module } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DATABASE, type Database } from '../../shared/db/database.js';
import {
  CLOCK,
  ID_GENERATOR,
  TOKEN_GENERATOR,
  type Clock,
  type IdGenerator,
  type TokenGenerator,
} from '../../shared/kernel/clock.js';
import {
  RESERVATION_REPOSITORY,
  USER_DIRECTORY,
  WISHLIST_ITEM_REPOSITORY,
  WISHLIST_REPOSITORY,
  type ReservationRepository,
  type UserDirectory,
  type WishlistItemRepository,
  type WishlistRepository,
} from './application/ports/repositories.js';
import { ReservationCommands } from './application/reservation-commands.js';
import { WishlistCommands } from './application/wishlist-commands.js';
import { WishlistQueries } from './application/wishlist-queries.js';
import {
  DrizzleReservationRepository,
  DrizzleUserDirectory,
  DrizzleWishlistItemRepository,
  DrizzleWishlistRepository,
} from './infrastructure/drizzle-wishlist.repositories.js';
import { SharedWishlistController } from './interface/http/shared.controller.js';
import { WishlistsController } from './interface/http/wishlists.controller.js';

@Module({
  controllers: [WishlistsController, SharedWishlistController],
  providers: [
    {
      provide: WISHLIST_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleWishlistRepository(db),
    },
    {
      provide: WISHLIST_ITEM_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleWishlistItemRepository(db),
    },
    {
      provide: RESERVATION_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleReservationRepository(db),
    },
    {
      provide: USER_DIRECTORY,
      inject: [DATABASE],
      useFactory: (db: Database) => new DrizzleUserDirectory(db),
    },
    {
      provide: TOKEN_GENERATOR,
      useValue: { next: () => randomBytes(16).toString('base64url') } satisfies TokenGenerator,
    },
    {
      provide: WishlistCommands,
      inject: [WISHLIST_REPOSITORY, WISHLIST_ITEM_REPOSITORY, CLOCK, ID_GENERATOR, TOKEN_GENERATOR],
      useFactory: (
        l: WishlistRepository,
        i: WishlistItemRepository,
        c: Clock,
        ids: IdGenerator,
        t: TokenGenerator,
      ) => new WishlistCommands(l, i, c, ids, t),
    },
    {
      provide: WishlistQueries,
      inject: [
        WISHLIST_REPOSITORY,
        WISHLIST_ITEM_REPOSITORY,
        RESERVATION_REPOSITORY,
        USER_DIRECTORY,
      ],
      useFactory: (
        l: WishlistRepository,
        i: WishlistItemRepository,
        r: ReservationRepository,
        u: UserDirectory,
      ) => new WishlistQueries(l, i, r, u),
    },
    {
      provide: ReservationCommands,
      inject: [WISHLIST_REPOSITORY, WISHLIST_ITEM_REPOSITORY, RESERVATION_REPOSITORY, CLOCK],
      useFactory: (
        l: WishlistRepository,
        i: WishlistItemRepository,
        r: ReservationRepository,
        c: Clock,
      ) => new ReservationCommands(l, i, r, c),
    },
  ],
  exports: [RESERVATION_REPOSITORY, WISHLIST_REPOSITORY, WISHLIST_ITEM_REPOSITORY],
})
export class WishlistModule {}
