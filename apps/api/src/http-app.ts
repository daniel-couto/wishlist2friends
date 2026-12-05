import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';
import { ENV, type Env as AppEnv } from './config/env.js';
import { registerOriginCheck } from './shared/http/origin-check.js';
import { generateRequestId } from './shared/logging/request-id.js';

/** Fastify options shared by production and tests. */
export function createFastifyAdapter(): FastifyAdapter {
  return new FastifyAdapter({
    genReqId: generateRequestId,
    requestIdHeader: false,
    bodyLimit: 64 * 1024, // JSON bodies of this API are small; reject large payloads early.
    trustProxy: true, // behind Cloudflare/reverse proxy; needed for real client IPs in rate limiting.
  });
}

/** App-level setup shared by production and tests (logger, shutdown, response headers). */
export function configureHttpApp(app: NestFastifyApplication): NestFastifyApplication {
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  const fastify = app.getHttpAdapter().getInstance();
  registerOriginCheck(fastify, [app.get<AppEnv>(ENV).PUBLIC_BASE_URL]);
  fastify.addHook('onSend', (req, reply, payload, done) => {
    void reply.header('x-request-id', req.id);
    done(null, payload);
  });
  return app;
}

export async function createHttpApp(env: Env): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.forRoot(env),
    createFastifyAdapter(),
    { bufferLogs: true },
  );
  return configureHttpApp(app);
}
