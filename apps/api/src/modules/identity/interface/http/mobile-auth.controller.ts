import { Body, Controller, HttpCode, Inject, Post, Req } from '@nestjs/common';
import {
  MobileRefreshRequestSchema,
  MobileSignInRequestSchema,
  type MobileRefreshRequest,
  type MobileSignInRequest,
  type MobileTokenPair,
} from '@w2f/contracts';
import { APIError } from 'better-auth/api';
import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyRequest } from 'fastify';
import { ENV, type Env } from '../../../../config/env.js';
import { clientIp } from '../../../../shared/http/client-ip.js';
import { FixedWindowLimiter } from '../../../../shared/http/fixed-window-limiter.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { AUTH, type Auth } from '../../infrastructure/better-auth.js';
import { MOBILE_TOKENS, type MobileTokens } from '../../infrastructure/mobile-tokens.js';

const invalidRefresh = () =>
  new ProblemException({
    type: 'invalid_refresh_token',
    title: 'Sessão expirada. Entre de novo.',
    status: 401,
  });

/** Android sign-in (ADR-0025). Google sign-in on Android comes later (Credential Manager). */
@Controller('v1/mobile')
export class MobileAuthController {
  /** Same budget as the web sign-in route (5 per minute), per client IP and per e-mail. */
  private readonly ipLimiter = new FixedWindowLimiter(5, 60_000);
  private readonly emailLimiter = new FixedWindowLimiter(5, 60_000);

  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(MOBILE_TOKENS) private readonly tokens: MobileTokens,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Post('sign-in')
  @HttpCode(200)
  async signIn(
    @Req() request: FastifyRequest,
    @Body(new ZodValidationPipe(MobileSignInRequestSchema)) body: MobileSignInRequest,
  ): Promise<MobileTokenPair> {
    const email = body.email.toLowerCase();
    if (
      !this.ipLimiter.hit(clientIp(request, this.env.CLIENT_IP_HEADER)) ||
      !this.emailLimiter.hit(email)
    ) {
      throw new ProblemException({
        type: 'too_many_requests',
        title: 'Muitas tentativas. Aguarde um minuto.',
        status: 429,
      });
    }
    let sessionToken: string;
    try {
      const result = await this.auth.api.signInEmail({
        body: { email, password: body.password },
        headers: fromNodeHeaders(request.headers),
      });
      sessionToken = result.token;
    } catch (e) {
      if (e instanceof APIError) {
        const code = typeof e.body?.code === 'string' ? e.body.code : 'unauthorized';
        throw new ProblemException({
          type: code,
          title: e.body?.message ?? 'Não foi possível entrar',
          status: code === 'EMAIL_NOT_VERIFIED' ? 403 : 401,
        });
      }
      throw e;
    }
    const pair = await this.tokens.issueForSessionToken(sessionToken);
    if (!pair) throw ProblemException.unauthorized();
    return pair;
  }

  @Post('token')
  @HttpCode(200)
  async refresh(
    @Body(new ZodValidationPipe(MobileRefreshRequestSchema)) body: MobileRefreshRequest,
  ): Promise<MobileTokenPair> {
    const pair = await this.tokens.refresh(body.refreshToken);
    if (!pair) throw invalidRefresh();
    return pair;
  }

  @Post('sign-out')
  @HttpCode(204)
  async signOut(
    @Body(new ZodValidationPipe(MobileRefreshRequestSchema)) body: MobileRefreshRequest,
  ): Promise<void> {
    await this.tokens.signOut(body.refreshToken);
  }
}
