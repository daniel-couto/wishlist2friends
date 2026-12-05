import type { FastifyInstance } from 'fastify';
import { ProblemException } from './problem.js';

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF defence in depth for cookie-authenticated endpoints: a state-changing request that carries
 * an Origin header must come from our own web origin. (SameSite=Lax cookies are the first layer;
 * JSON-only bodies the second.) Requests without Origin (server-to-server, mobile) pass.
 */
export function registerOriginCheck(
  fastify: FastifyInstance,
  allowedOrigins: readonly string[],
): void {
  const allowed = new Set(allowedOrigins.map((o) => new URL(o).origin));
  fastify.addHook('onRequest', (request, _reply, done) => {
    const origin = request.headers.origin;
    if (UNSAFE.has(request.method) && origin && !allowed.has(origin)) {
      done(
        new ProblemException({
          type: 'forbidden_origin',
          title: 'Cross-site request refused',
          status: 403,
        }),
      );
      return;
    }
    done();
  });
}
