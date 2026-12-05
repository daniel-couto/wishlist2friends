import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import type { Env } from './config/env.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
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
        IdentityModule,
        CatalogModule,
      ],
      controllers: [HealthController],
      providers: [{ provide: APP_FILTER, useClass: ProblemFilter }],
    };
  }
}
