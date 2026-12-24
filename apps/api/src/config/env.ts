import { z } from 'zod';

/**
 * Environment is parsed once at startup; the process refuses to boot on invalid config
 * rather than failing later at first use.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  ROLE: z.enum(['api', 'worker']).default('api'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** Maintainer-only credential for admin endpoints (store registry). Not a user login. */
  ADMIN_TOKEN: z.string().min(32, 'ADMIN_TOKEN must have at least 32 characters'),

  /** Public origin of the web app; the browser reaches the api through it (same-origin cookies). */
  PUBLIC_BASE_URL: z.url().default('http://localhost:3000'),
  /** Signs session cookies and tokens (Better Auth). */
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must have at least 32 characters'),
  /** Signs image-proxy URLs so the proxy only fetches images the api itself extracted. */
  IMAGE_SIGNING_SECRET: z.string().min(32, 'IMAGE_SIGNING_SECRET must have at least 32 characters'),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  /** Extra Google client ids accepted for ID-token sign-in (Android), comma separated. */
  GOOGLE_EXTRA_CLIENT_IDS: z.string().optional(),
  /**
   * Offers Google sign-in in the Android app. Separate from the website's GOOGLE_SIGN_IN because the
   * app also needs an Android OAuth client in Google Cloud (ADR-0043).
   */
  GOOGLE_ANDROID_SIGN_IN: z.enum(['on', 'off']).default('off'),

  /** "console" logs e-mails (development); "smtp" sends through any SMTP provider. */
  MAIL_TRANSPORT: z.enum(['console', 'smtp']).default('console'),
  MAIL_FROM: z.string().default('Wish2Friends <no-reply@localhost>'),
  SMTP_URL: z.string().optional(),

  /**
   * Header carrying the real client IP, set by our edge. Production behind Cloudflare Tunnel:
   * cf-connecting-ip (Cloudflare overwrites any client value). x-forwarded-for is spoofable.
   */
  CLIENT_IP_HEADER: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .default('x-forwarded-for'),
  /** Dead-man's switch (e.g. Healthchecks.io): the worker pings it every 5 minutes while healthy. */
  HEALTHCHECK_PING_URL: z.url({ protocol: /^https$/ }).optional(),
  /** Page describing our crawler, sent in the User-Agent (prompt §5.2). */
  BOT_INFO_URL: z.url().default('https://github.com/daniel-couto/wishlist2friends'),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.superRefine((env, ctx) => {
    if (env.MAIL_TRANSPORT === 'smtp' && !env.SMTP_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_URL'],
        message: 'required when MAIL_TRANSPORT=smtp',
      });
    }
    // The console transport logs whole e-mails (address and one-time links): never in production.
    if (env.NODE_ENV === 'production' && env.MAIL_TRANSPORT === 'console') {
      ctx.addIssue({
        code: 'custom',
        path: ['MAIL_TRANSPORT'],
        message: 'console would log e-mails in production; use smtp',
      });
    }
    if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_CLIENT_SECRET'],
        message: 'set both Google client id and secret',
      });
    }
    if (env.GOOGLE_ANDROID_SIGN_IN === 'on' && !env.GOOGLE_CLIENT_ID) {
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_CLIENT_ID'],
        message: 'required when GOOGLE_ANDROID_SIGN_IN=on',
      });
    }
  }).safeParse(withoutEmptyValues(source));
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${details}`);
  }
  return parsed.data;
}

/** `KEY=` in a .env file means "not set", not "set to an empty string". */
function withoutEmptyValues(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
}

export const ENV = Symbol('ENV');
