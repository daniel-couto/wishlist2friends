import { Test } from '@nestjs/testing';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from '../../src/app.module.js';
import type { Env } from '../../src/config/env.js';
import { createFastifyAdapter, configureHttpApp } from '../../src/http-app.js';
import {
  STORE_REPOSITORY,
  type StoreRepository,
} from '../../src/modules/catalog/application/ports/store-repository.js';
import { DATABASE } from '../../src/shared/db/database.js';
import { MAILER, type Mailer } from '../../src/shared/mail/mailer.js';

export interface TestAppOptions {
  env: Env;
  storeRepository?: StoreRepository;
  /** Replaces the Drizzle database (e.g. a stub whose execute() fails). */
  database?: unknown;
  mailer?: Mailer;
}

export async function createTestApp(opts: TestAppOptions): Promise<NestFastifyApplication> {
  let builder = Test.createTestingModule({ imports: [AppModule.forRoot(opts.env)] });
  if (opts.storeRepository)
    builder = builder.overrideProvider(STORE_REPOSITORY).useValue(opts.storeRepository);
  if (opts.database) builder = builder.overrideProvider(DATABASE).useValue(opts.database);
  if (opts.mailer) builder = builder.overrideProvider(MAILER).useValue(opts.mailer);
  const moduleRef = await builder.compile();
  const app = configureHttpApp(
    moduleRef.createNestApplication<NestFastifyApplication>(createFastifyAdapter()),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}
