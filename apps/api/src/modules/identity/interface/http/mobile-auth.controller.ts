import { Body, Controller, Get, HttpCode, Inject, Post, Req } from '@nestjs/common';
import {
  MobileGoogleSignInRequestSchema,
  MobileRefreshRequestSchema,
  MobileSignInRequestSchema,
  type MobileConfig,
  type MobileGoogleSignInRequest,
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

const tooManyRequests = () =>
  new ProblemException({
    type: 'too_many_requests',
    title: 'Muitas tentativas. Aguarde um minuto.',
    status: 429,
  });

/** Better Auth reports a refused link only through this message (its code is OAUTH_LINK_ERROR). */
const NOT_LINKED = 'account not linked';

/** Android sign-in with e-mail and password (ADR-0025) or with Google (ADR-0043). */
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
      throw tooManyRequests();
    }
    return this.issueTokens(async () => {
      const result = await this.auth.api.signInEmail({
        body: { email, password: body.password },
        headers: fromNodeHeaders(request.headers),
      });
      return result.token;
    });
  }

  /** Lets the app show the Google button without a new release when the server turns it on. */
  @Get('config')
  config(): MobileConfig {
    return { googleClientId: this.googleClientId() };
  }

  /**
   * The ID token comes from Credential Manager. Better Auth checks Google's signature, the audience
   * and the nonce, then applies the same account rules as the website (ADR-0039).
   */
  @Post('google-sign-in')
  @HttpCode(200)
  async googleSignIn(
    @Req() request: FastifyRequest,
    @Body(new ZodValidationPipe(MobileGoogleSignInRequestSchema)) body: MobileGoogleSignInRequest,
  ): Promise<MobileTokenPair> {
    if (!this.googleClientId()) {
      throw new ProblemException({
        type: 'google_sign_in_off',
        title: 'A entrada com o Google não está disponível.',
        status: 404,
      });
    }
    if (!this.ipLimiter.hit(clientIp(request, this.env.CLIENT_IP_HEADER))) throw tooManyRequests();
    return this.issueTokens(async () => {
      const result = await this.auth.api.signInSocial({
        body: { provider: 'google', idToken: { token: body.idToken, nonce: body.nonce } },
        headers: fromNodeHeaders(request.headers),
      });
      return 'token' in result ? result.token : null;
    });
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

  private googleClientId(): string | null {
    return this.env.GOOGLE_ANDROID_SIGN_IN === 'on' ? (this.env.GOOGLE_CLIENT_ID ?? null) : null;
  }

  /** Runs a Better Auth sign-in and trades its session for the app's token pair. */
  private async issueTokens(signIn: () => Promise<string | null>): Promise<MobileTokenPair> {
    let sessionToken: string | null;
    try {
      sessionToken = await signIn();
    } catch (e) {
      if (!(e instanceof APIError)) throw e;
      const message = e.body?.message;
      const code =
        message === NOT_LINKED
          ? 'account_not_linked'
          : typeof e.body?.code === 'string'
            ? e.body.code
            : 'unauthorized';
      throw new ProblemException({
        type: code,
        title: message ?? 'Não foi possível entrar',
        status: code === 'EMAIL_NOT_VERIFIED' || code === 'account_not_linked' ? 403 : 401,
      });
    }
    const pair = sessionToken ? await this.tokens.issueForSessionToken(sessionToken) : null;
    if (!pair) throw ProblemException.unauthorized();
    return pair;
  }
}
