import { Module } from '@nestjs/common';
import { DATABASE, type Database } from '../../shared/db/database.js';
import { CLOCK, ID_GENERATOR, type Clock, type IdGenerator } from '../../shared/kernel/clock.js';
import { DomainRateLimiter } from '../../shared/net/domain-rate-limiter.js';
import { RobotsPolicy } from '../../shared/net/robots-policy.js';
import { SafeHttpClient } from '../../shared/net/safe-http-client.js';
import { ExtractProductFromUrl } from './application/extract-product.js';
import {
  PRODUCT_PAGE_FETCHER,
  type ProductPageFetcher,
} from './application/ports/product-page-fetcher.js';
import { HttpProductPageFetcher } from './infrastructure/http-product-page-fetcher.js';
import { ExtractController } from './interface/http/extract.controller.js';
import { STORE_REPOSITORY, type StoreRepository } from './application/ports/store-repository.js';
import { ListStores } from './application/list-stores.js';
import { RegisterStore } from './application/register-store.js';
import { DrizzleStoreRepository } from './infrastructure/drizzle-store.repository.js';
import { StoresController } from './interface/http/stores.controller.js';
import { GetPriceHistory } from './application/get-price-history.js';
import { LinkToCatalog } from './application/link-to-catalog.js';
import { MatchProduct } from './application/match-product.js';
import {
  OFFER_REPOSITORY,
  PRODUCT_REPOSITORY,
  type OfferRepository,
  type ProductRepository,
} from './application/ports/catalog-repositories.js';
import { ProductAdmin } from './application/product-admin.js';
import { RecentPages } from './application/recent-pages.js';
import { RefreshOfferPrices } from './application/refresh-offer-prices.js';
import {
  DrizzleOfferRepository,
  DrizzleProductRepository,
} from './infrastructure/drizzle-catalog.repositories.js';
import { SearchProducts } from './application/search-products.js';
import { OffersController } from './interface/http/offers.controller.js';
import { ProductAdminController } from './interface/http/product-admin.controller.js';
import { ProductsController } from './interface/http/products.controller.js';

/**
 * Composition root of the catalog module. Use cases are plain classes (no Nest decorators),
 * so they are wired here with factories; that keeps application/ free of framework imports.
 */
@Module({
  controllers: [
    StoresController,
    ExtractController,
    OffersController,
    ProductsController,
    ProductAdminController,
  ],
  providers: [
    {
      provide: STORE_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database): StoreRepository => new DrizzleStoreRepository(db),
    },
    {
      provide: RegisterStore,
      inject: [STORE_REPOSITORY, CLOCK, ID_GENERATOR],
      useFactory: (repo: StoreRepository, clock: Clock, ids: IdGenerator) =>
        new RegisterStore(repo, clock, ids),
    },
    {
      provide: PRODUCT_PAGE_FETCHER,
      inject: [SafeHttpClient, RobotsPolicy, DomainRateLimiter],
      useFactory: (
        http: SafeHttpClient,
        robots: RobotsPolicy,
        limiter: DomainRateLimiter,
      ): ProductPageFetcher => new HttpProductPageFetcher(http, robots, limiter),
    },
    {
      provide: ExtractProductFromUrl,
      inject: [PRODUCT_PAGE_FETCHER, STORE_REPOSITORY, CLOCK],
      useFactory: (fetcher: ProductPageFetcher, repo: StoreRepository, clock: Clock) =>
        new ExtractProductFromUrl(fetcher, repo, clock),
    },
    {
      provide: ListStores,
      inject: [STORE_REPOSITORY],
      useFactory: (repo: StoreRepository) => new ListStores(repo),
    },
    {
      provide: PRODUCT_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database): ProductRepository => new DrizzleProductRepository(db),
    },
    {
      provide: OFFER_REPOSITORY,
      inject: [DATABASE],
      useFactory: (db: Database): OfferRepository => new DrizzleOfferRepository(db),
    },
    {
      provide: RecentPages,
      inject: [CLOCK],
      useFactory: (c: Clock) => new RecentPages(c),
    },
    {
      provide: LinkToCatalog,
      inject: [PRODUCT_REPOSITORY, OFFER_REPOSITORY, CLOCK, ID_GENERATOR, RecentPages],
      useFactory: (
        p: ProductRepository,
        o: OfferRepository,
        c: Clock,
        ids: IdGenerator,
        pages: RecentPages,
      ) => new LinkToCatalog(p, o, c, ids, pages),
    },
    {
      provide: SearchProducts,
      inject: [PRODUCT_REPOSITORY, OFFER_REPOSITORY],
      useFactory: (p: ProductRepository, o: OfferRepository) => new SearchProducts(p, o),
    },
    {
      provide: MatchProduct,
      inject: [PRODUCT_REPOSITORY, OFFER_REPOSITORY],
      useFactory: (p: ProductRepository, o: OfferRepository) => new MatchProduct(p, o),
    },
    {
      provide: RefreshOfferPrices,
      inject: [OFFER_REPOSITORY, PRODUCT_REPOSITORY, ExtractProductFromUrl, CLOCK, ID_GENERATOR],
      useFactory: (
        o: OfferRepository,
        p: ProductRepository,
        e: ExtractProductFromUrl,
        c: Clock,
        ids: IdGenerator,
      ) => new RefreshOfferPrices(o, p, e, c, ids),
    },
    {
      provide: ProductAdmin,
      inject: [PRODUCT_REPOSITORY, OFFER_REPOSITORY, CLOCK, ID_GENERATOR],
      useFactory: (p: ProductRepository, o: OfferRepository, c: Clock, ids: IdGenerator) =>
        new ProductAdmin(p, o, c, ids),
    },
    {
      provide: GetPriceHistory,
      inject: [OFFER_REPOSITORY, CLOCK],
      useFactory: (o: OfferRepository, c: Clock) => new GetPriceHistory(o, () => c.now()),
    },
  ],
  exports: [LinkToCatalog, RefreshOfferPrices],
})
export class CatalogModule {}
