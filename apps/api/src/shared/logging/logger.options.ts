import type { Params } from 'nestjs-pino';
import type { Env } from '../../config/env.js';

/** Structured JSON logs; pretty output only in local development. */
export function loggerOptions(env: Env): Params {
  return {
    pinoHttp: {
      level: env.LOG_LEVEL,
      // Fastify already assigned req.id (see main.ts); reuse it as the log correlation id.
      genReqId: (req) => (req as unknown as { id: string }).id,
      customProps: () => ({ role: env.ROLE }),
      redact: {
        paths: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-admin-token"]'],
        remove: true,
      },
      ...(env.NODE_ENV === 'development' ? { transport: { target: 'pino-pretty' } } : {}),
    },
  };
}
