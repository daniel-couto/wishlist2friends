import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  createParamDecorator,
} from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyRequest } from 'fastify';
import { ProblemException } from '../../../../shared/http/problem.js';
import { AUTH, type Auth } from '../../infrastructure/better-auth.js';
import { MOBILE_TOKENS, type MobileTokens } from '../../infrastructure/mobile-tokens.js';
import type { CurrentUser } from './current-user.js';

export type { CurrentUser } from './current-user.js';

type RequestWithUser = FastifyRequest & { currentUser?: CurrentUser };

const BEARER = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/;

export async function resolveCurrentUser(
  auth: Auth,
  tokens: MobileTokens,
  request: FastifyRequest,
): Promise<CurrentUser | null> {
  // The Android app sends a short-lived access token (ADR-0025); browsers send the cookie.
  const authorization = request.headers.authorization;
  if (authorization) {
    const match = BEARER.exec(authorization);
    return match?.[1] ? tokens.verifyAccessToken(match[1]) : null;
  }
  const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
  if (!session) return null;
  const { id, email, name, emailVerified } = session.user;
  return { id, email, name, emailVerified, sessionCreatedAt: new Date(session.session.createdAt) };
}

/** Requires a valid session (cookie, or bearer token for future mobile clients). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(MOBILE_TOKENS) private readonly tokens: MobileTokens,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = await resolveCurrentUser(this.auth, this.tokens, request);
    if (!user) throw ProblemException.unauthorized();
    request.currentUser = user;
    return true;
  }
}

/** Like AuthGuard but lets anonymous requests through (public pages that change with the viewer). */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(MOBILE_TOKENS) private readonly tokens: MobileTokens,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    request.currentUser = (await resolveCurrentUser(this.auth, this.tokens, request)) ?? undefined;
    return true;
  }
}

export const User = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CurrentUser | undefined => {
    return ctx.switchToHttp().getRequest<RequestWithUser>().currentUser;
  },
);
