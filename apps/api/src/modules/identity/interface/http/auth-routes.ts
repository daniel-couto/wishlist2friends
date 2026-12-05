import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { fromNodeHeaders } from 'better-auth/node';
import type { Auth } from '../../infrastructure/better-auth.js';

/**
 * Bridges Fastify <-> Better Auth's fetch-style handler (pattern from better-auth.com/docs/integrations/fastify),
 * with one fix: every Set-Cookie header is forwarded (Headers.forEach would merge them).
 */
export function registerAuthRoutes(
  fastify: FastifyInstance,
  auth: Auth,
  publicBaseUrl: string,
): void {
  fastify.route({
    method: ['GET', 'POST'],
    url: '/api/auth/*',
    async handler(request: FastifyRequest, reply: FastifyReply) {
      const url = new URL(request.url, publicBaseUrl);
      const hasBody =
        request.method !== 'GET' && request.body !== undefined && request.body !== null;
      const response = await auth.handler(
        new Request(url, {
          method: request.method,
          headers: fromNodeHeaders(request.headers),
          ...(hasBody ? { body: JSON.stringify(request.body) } : {}),
        }),
      );
      void reply.status(response.status);
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() !== 'set-cookie') void reply.header(key, value);
      });
      const cookies = response.headers.getSetCookie();
      if (cookies.length > 0) void reply.header('set-cookie', cookies);
      return reply.send(response.body ? await response.text() : null);
    },
  });
}
