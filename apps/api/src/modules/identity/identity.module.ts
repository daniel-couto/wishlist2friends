import { Global, Inject, Module, type OnModuleInit } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { FastifyInstance } from 'fastify';
import { ENV, type Env } from '../../config/env.js';
import { DATABASE, type Database } from '../../shared/db/database.js';
import { MAILER, type Mailer } from '../../shared/mail/mailer.js';
import { createMailer } from '../../shared/mail/mailers.js';
import { AUTH, type Auth, createAuth } from './infrastructure/better-auth.js';
import { MOBILE_TOKENS, MobileTokens } from './infrastructure/mobile-tokens.js';
import { AuthGuard, OptionalAuthGuard } from './interface/http/auth.guard.js';
import { MobileAuthController } from './interface/http/mobile-auth.controller.js';
import { registerAuthRoutes } from './interface/http/auth-routes.js';

/** Global so any module's controller can use AuthGuard / @User(). */
@Global()
@Module({
  controllers: [MobileAuthController],
  providers: [
    {
      provide: MOBILE_TOKENS,
      inject: [DATABASE, ENV],
      useFactory: (db: Database, env: Env) => new MobileTokens(db, env.BETTER_AUTH_SECRET),
    },
    { provide: MAILER, inject: [ENV], useFactory: (env: Env) => createMailer(env) },
    {
      provide: AUTH,
      inject: [ENV, DATABASE, MAILER],
      useFactory: (env: Env, db: Database, mailer: Mailer) => createAuth(env, db, mailer),
    },
    AuthGuard,
    OptionalAuthGuard,
  ],
  exports: [AUTH, MAILER, MOBILE_TOKENS, AuthGuard, OptionalAuthGuard],
})
export class IdentityModule implements OnModuleInit {
  constructor(
    private readonly adapterHost: HttpAdapterHost,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onModuleInit(): void {
    const fastify = this.adapterHost.httpAdapter?.getInstance<FastifyInstance>();
    if (fastify) registerAuthRoutes(fastify, this.auth, this.env.PUBLIC_BASE_URL);
  }
}
