import type { Params } from 'nestjs-pino';
import type { Env } from '../../config/env.js';
import { redactUrl } from './redact-url.js';

/** Structured JSON logs; pretty output only in local development. */
export function loggerOptions(env: Env): Params {
  return {
    pinoHttp: {
      level: env.LOG_LEVEL,
      // Fastify already assigned req.id (see main.ts); reuse it as the log correlation id.
      genReqId: (req) => (req as unknown as { id: string }).id,
      customProps: () => ({ role: env.ROLE }),
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          'req.headers["x-admin-token"]',
          // Sign-in responses set the session cookie; the default serializer logs response headers.
          'res.headers["set-cookie"]',
        ],
        remove: true,
      },
      serializers: {
        // Runs on the already serialized request; share-link, invite and e-mail tokens stay out.
        req: (req: { url?: string }) => {
          if (typeof req.url === 'string') req.url = redactUrl(req.url);
          return req;
        },
      },
      ...(env.NODE_ENV === 'development' ? { transport: { target: 'pino-pretty' } } : {}),
    },
  };
}
