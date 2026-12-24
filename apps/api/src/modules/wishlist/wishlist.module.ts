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
import { SocialModule } from '../social/social.module.js';
import { Friendships } from '../social/social.public.js';
import { ListAccessResolver } from './application/list-access.js';
import { MyReservations } from './application/my-reservations.js';
import { Moderation } from './application/moderation.js';
import { StoreSuggestions } from './application/store-suggestions.js';
import { StoreSuggestionsController } from './interface/http/store-suggestions.controller.js';
import { FriendshipCheckerAdapter } from './infrastructure/social-adapter.js';
import { FriendWishlistsController } from './interface/http/friend-wishlists.controller.js';
import { ModerationAdminController } from './interface/http/moderation-admin.controller.js';
import { PriceAlerts } from './application/price-alerts.js';
import {
  CATALOG_LINKER,
  CATALOG_READER,
  FRIENDSHIP_CHECKER,
  MY_RESERVATIONS_REPOSITORY,
  type MyReservationsRepository,
  REPORT_REPOSITORY,
  STORE_SUGGESTION_REPOSITORY,
  type FriendshipChecker,
  type StoreSuggestionRepository,
  type ReportRepository,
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
  DrizzleReportRepository,
  DrizzleReservationRepository,
  DrizzleStoreSuggestionRepository,
  DrizzleUserDirectory,
  DrizzleWishlistItemRepository,
  DrizzleWishlistRepository,
} from './infrastructure/drizzle-wishlist.repositories.js';
import { DrizzleMyReservationsRepository } from './infrastructure/drizzle-my-reservations.repository.js';
import { MyReservationsController } from './interface/http/my-reservations.controller.js';
import { SharedWishlistController } from './interface/http/shared.controller.js';
import { WishlistsController } from './interface/http/wishlists.controller.js';

@Module({
  imports: [CatalogModule, SocialModule],
  controllers: [
    WishlistsController,
    SharedWishlistController,
    FriendWishlistsController,
    ModerationAdminController,
    StoreSuggestionsController,
    MyReservationsController,
  ],
  providers: [
    {
      provide: MY_RESERVATIONS_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database): MyReservationsRepository =>
        new DrizzleMyReservationsRepository(db),
    },
    {
      provide: MyReservations,
      inject: [MY_RESERVATIONS_REPOSITORY, CLOCK],
      useFactory: (r: MyReservationsRepository, c: Clock) => new MyReservations(r, c),
    },
    {
      provide: FRIENDSHIP_CHECKER,
      inject: [Friendships],
      useFactory: (f: Friendships): FriendshipChecker => new FriendshipCheckerAdapter(f),
    },
    {
      provide: ListAccessResolver,
      inject: [WISHLIST_REPOSITORY, WISHLIST_ITEM_REPOSITORY, FRIENDSHIP_CHECKER],
      useFactory: (l: WishlistRepository, i: WishlistItemRepository, f: FriendshipChecker) =>
        new ListAccessResolver(l, i, f),
    },
    {
      provide: REPORT_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database): ReportRepository => new DrizzleReportRepository(db),
    },
    {
      provide: Moderation,
      inject: [ListAccessResolver, WISHLIST_REPOSITORY, REPORT_REPOSITORY, CLOCK, ID_GENERATOR],
      useFactory: (
        a: ListAccessResolver,
        l: WishlistRepository,
        r: ReportRepository,
        c: Clock,
        ids: IdGenerator,
      ) => new Moderation(a, l, r, c, ids),
    },
    {
      provide: STORE_SUGGESTION_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database): StoreSuggestionRepository =>
        new DrizzleStoreSuggestionRepository(db),
    },
    {
      provide: StoreSuggestions,
      inject: [
        ListAccessResolver,
        WISHLIST_ITEM_REPOSITORY,
        STORE_SUGGESTION_REPOSITORY,
        REPORT_REPOSITORY,
        CLOCK,
        ID_GENERATOR,
      ],
      useFactory: (
        a: ListAccessResolver,
        i: WishlistItemRepository,
        s: StoreSuggestionRepository,
        r: ReportRepository,
        c: Clock,
        ids: IdGenerator,
      ) => new StoreSuggestions(a, i, s, r, c, ids),
    },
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
        ListAccessResolver,
        FRIENDSHIP_CHECKER,
      ],
      useFactory: (
        l: WishlistRepository,
        i: WishlistItemRepository,
        r: ReservationRepository,
        u: UserDirectory,
        catalog: CatalogReader,
        access: ListAccessResolver,
        friends: FriendshipChecker,
      ) => new WishlistQueries(l, i, r, u, catalog, access, friends),
    },
    {
      provide: ReservationCommands,
      inject: [ListAccessResolver, RESERVATION_REPOSITORY, CLOCK],
      useFactory: (a: ListAccessResolver, r: ReservationRepository, c: Clock) =>
        new ReservationCommands(a, r, c),
    },
  ],
  exports: [
    RESERVATION_REPOSITORY,
    WISHLIST_REPOSITORY,
    WISHLIST_ITEM_REPOSITORY,
    PriceAlerts,
    ListAccessResolver,
  ],
})
export class WishlistModule {}
