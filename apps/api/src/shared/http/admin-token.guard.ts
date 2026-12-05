import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { timingSafeEqual } from 'node:crypto';
import { ENV, type Env } from '../../config/env.js';
import { ProblemException } from './problem.js';

/**
 * Temporary protection for maintainer-only endpoints until user auth and roles exist (Phase 1).
 * Constant-time comparison avoids leaking the token through response timing.
 */
@Injectable()
export class AdminTokenGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
    const header = context.switchToHttp().getRequest<FastifyRequest>().headers['x-admin-token'];
    const given = Buffer.from(typeof header === 'string' ? header : '');
    const expected = Buffer.from(this.env.ADMIN_TOKEN);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw ProblemException.unauthorized();
    }
    return true;
  }
}
