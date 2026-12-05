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

/** What the rest of the app knows about the signed-in user. */
export interface CurrentUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly emailVerified: boolean;
  /** When the current sign-in happened; sensitive changes need a recent one (re-authentication). */
  readonly sessionCreatedAt: Date;
}

type RequestWithUser = FastifyRequest & { currentUser?: CurrentUser };

export async function resolveCurrentUser(
  auth: Auth,
  request: FastifyRequest,
): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
  if (!session) return null;
  const { id, email, name, emailVerified } = session.user;
  return { id, email, name, emailVerified, sessionCreatedAt: new Date(session.session.createdAt) };
}

/** Requires a valid session (cookie, or bearer token for future mobile clients). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(AUTH) private readonly auth: Auth) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = await resolveCurrentUser(this.auth, request);
    if (!user) throw ProblemException.unauthorized();
    request.currentUser = user;
    return true;
  }
}

/** Like AuthGuard but lets anonymous requests through (public pages that change with the viewer). */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(@Inject(AUTH) private readonly auth: Auth) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    request.currentUser = (await resolveCurrentUser(this.auth, request)) ?? undefined;
    return true;
  }
}

export const User = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CurrentUser | undefined => {
    return ctx.switchToHttp().getRequest<RequestWithUser>().currentUser;
  },
);
