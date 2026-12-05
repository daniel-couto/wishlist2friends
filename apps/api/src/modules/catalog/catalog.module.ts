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

/**
 * Composition root of the catalog module. Use cases are plain classes (no Nest decorators),
 * so they are wired here with factories; that keeps application/ free of framework imports.
 */
@Module({
  controllers: [StoresController, ExtractController],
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
  ],
})
export class CatalogModule {}
