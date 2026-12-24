import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import type { Env } from './config/env.js';
import { FeedbackModule } from './modules/feedback/feedback.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { GivingModule } from './modules/giving/giving.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { PoolModule } from './modules/pool/pool.module.js';
import { SocialModule } from './modules/social/social.module.js';
import { PrivacyModule } from './modules/privacy/privacy.module.js';
import { WishlistModule } from './modules/wishlist/wishlist.module.js';
import { ImagesController } from './shared/net/images.controller.js';
import { NetModule } from './shared/net/net.module.js';
import { CoreModule } from './shared/core.module.js';
import { HealthController } from './shared/health/health.controller.js';
import { ProblemFilter } from './shared/http/problem.filter.js';
import { loggerOptions } from './shared/logging/logger.options.js';

@Module({})
export class AppModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        LoggerModule.forRoot(loggerOptions(env)),
        CoreModule.forRoot(env),
        NetModule,
        IdentityModule,
        CatalogModule,
        SocialModule,
        WishlistModule,
        PoolModule,
        GivingModule,
        PrivacyModule,
        FeedbackModule,
      ],
      controllers: [HealthController, ImagesController],
      providers: [{ provide: APP_FILTER, useClass: ProblemFilter }],
    };
  }
}
