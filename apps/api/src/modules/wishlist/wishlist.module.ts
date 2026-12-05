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
import { ENV, type Env } from '../../config/env.js';
import { MAILER, type Mailer } from '../../shared/mail/mailer.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { LinkToCatalog } from '../catalog/catalog.public.js';
import { PriceAlerts } from './application/price-alerts.js';
import {
  CATALOG_LINKER,
  CATALOG_READER,
  PRICE_ALERT_CANDIDATES,
  USER_CONTACT,
  type CatalogLinker,
  type CatalogReader,
  type PriceAlertCandidates,
  type UserContact,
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
  CatalogLinkerAdapter,
  DrizzleCatalogReader,
  DrizzlePriceAlertCandidates,
  DrizzleUserContact,
} from './infrastructure/catalog-adapters.js';
import {
  DrizzleReservationRepository,
  DrizzleUserDirectory,
  DrizzleWishlistItemRepository,
  DrizzleWishlistRepository,
} from './infrastructure/drizzle-wishlist.repositories.js';
import { SharedWishlistController } from './interface/http/shared.controller.js';
import { WishlistsController } from './interface/http/wishlists.controller.js';

@Module({
  imports: [CatalogModule],
  controllers: [WishlistsController, SharedWishlistController],
  providers: [
    {
      provide: CATALOG_LINKER,
      inject: [LinkToCatalog],
      useFactory: (link: LinkToCatalog): CatalogLinker => new CatalogLinkerAdapter(link),
    },
    {
      provide: CATALOG_READER,
      inject: [DATABASE],
      useFactory: (db: Database): CatalogReader => new DrizzleCatalogReader(db),
    },
    {
      provide: PRICE_ALERT_CANDIDATES,
      inject: [DATABASE],
      useFactory: (db: Database): PriceAlertCandidates => new DrizzlePriceAlertCandidates(db),
    },
    {
      provide: USER_CONTACT,
      inject: [DATABASE],
      useFactory: (db: Database): UserContact => new DrizzleUserContact(db),
    },
    {
      provide: PriceAlerts,
      inject: [PRICE_ALERT_CANDIDATES, WISHLIST_ITEM_REPOSITORY, USER_CONTACT, MAILER, CLOCK, ENV],
      useFactory: (
        c: PriceAlertCandidates,
        i: WishlistItemRepository,
        u: UserContact,
        m: Mailer,
        clock: Clock,
        env: Env,
      ) => new PriceAlerts(c, i, u, m, clock, env.PUBLIC_BASE_URL),
    },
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
      inject: [
        WISHLIST_REPOSITORY,
        WISHLIST_ITEM_REPOSITORY,
        CLOCK,
        ID_GENERATOR,
        TOKEN_GENERATOR,
        CATALOG_LINKER,
      ],
      useFactory: (
        l: WishlistRepository,
        i: WishlistItemRepository,
        c: Clock,
        ids: IdGenerator,
        t: TokenGenerator,
        catalog: CatalogLinker,
      ) => new WishlistCommands(l, i, c, ids, t, catalog),
    },
    {
      provide: WishlistQueries,
      inject: [
        WISHLIST_REPOSITORY,
        WISHLIST_ITEM_REPOSITORY,
        RESERVATION_REPOSITORY,
        USER_DIRECTORY,
        CATALOG_READER,
      ],
      useFactory: (
        l: WishlistRepository,
        i: WishlistItemRepository,
        r: ReservationRepository,
        u: UserDirectory,
        catalog: CatalogReader,
      ) => new WishlistQueries(l, i, r, u, catalog),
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
  exports: [RESERVATION_REPOSITORY, WISHLIST_REPOSITORY, WISHLIST_ITEM_REPOSITORY, PriceAlerts],
})
export class WishlistModule {}
