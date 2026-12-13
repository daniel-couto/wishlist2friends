import { DurableObject } from 'cloudflare:workers';

/**
 * Cloudflare edge for Wish2Friends (ADR-0036).
 *
 * - Every HTTP request goes to one container that runs the site (port 3000) and the api behind it.
 *   The container sleeps after INACTIVITY_TIMEOUT_MS without requests and starts again on the next.
 * - A Cron Trigger starts a second, short-lived container with ROLE=tick that runs every background
 *   job once and exits (apps/api/src/worker/tick.ts).
 */

const SITE_PORT = 3000;
/** 1/4 vCPU, 1 GiB: room for the Node api and the Next.js server in one container. */
const INSTANCE = 'basic';
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;
/** Header the api trusts for the visitor IP (CLIENT_IP_HEADER); set only here, never by clients. */
const CLIENT_IP_HEADER = 'x-w2f-client-ip';

export interface Env {
  APP: DurableObjectNamespace<App>;
  TICK: DurableObjectNamespace<Tick>;
  // Plain settings (wrangler.jsonc "vars").
  PUBLIC_BASE_URL: string;
  MAIL_FROM: string;
  GOOGLE_SIGN_IN: string;
  LEGAL_OPERATOR_NAME: string;
  CONTACT_EMAIL: string;
  // Secrets (wrangler secret put / secret bulk).
  DATABASE_URL: string;
  ADMIN_TOKEN: string;
  BETTER_AUTH_SECRET: string;
  IMAGE_SIGNING_SECRET: string;
  SMTP_URL: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_EXTRA_CLIENT_IDS?: string;
  HEALTHCHECK_PING_URL?: string;
}

/** Environment shared by the site/api container and the tick container. */
function containerEnv(env: Env, role: 'api' | 'tick'): Record<string, string> {
  const values: Record<string, string | undefined> = {
    NODE_ENV: 'production',
    LOG_LEVEL: 'info',
    ROLE: role,
    DATABASE_URL: env.DATABASE_URL,
    ADMIN_TOKEN: env.ADMIN_TOKEN,
    PUBLIC_BASE_URL: env.PUBLIC_BASE_URL,
    BETTER_AUTH_SECRET: env.BETTER_AUTH_SECRET,
    IMAGE_SIGNING_SECRET: env.IMAGE_SIGNING_SECRET,
    CLIENT_IP_HEADER,
    MAIL_TRANSPORT: 'smtp',
    MAIL_FROM: env.MAIL_FROM,
    SMTP_URL: env.SMTP_URL,
    GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET,
    GOOGLE_EXTRA_CLIENT_IDS: env.GOOGLE_EXTRA_CLIENT_IDS,
    GOOGLE_SIGN_IN: env.GOOGLE_SIGN_IN,
    LEGAL_OPERATOR_NAME: env.LEGAL_OPERATOR_NAME,
    CONTACT_EMAIL: env.CONTACT_EMAIL,
    HEALTHCHECK_PING_URL: role === 'tick' ? env.HEALTHCHECK_PING_URL : undefined,
  };
  return Object.fromEntries(
    Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}

export class App extends DurableObject<Env> {
  private starting: Promise<void> | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const container = ctx.container!;
    if (container.running) {
      void ctx.blockConcurrencyWhile(() => container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS));
    }
  }

  override async fetch(request: Request): Promise<Response> {
    this.starting ??= this.startAndWait().finally(() => {
      this.starting = undefined;
    });
    await this.starting;
    const url = new URL(request.url);
    url.protocol = 'http:';
    url.host = 'container';
    return this.ctx.container!.getTcpPort(SITE_PORT).fetch(new Request(url, request));
  }

  private async startAndWait(): Promise<void> {
    const container = this.ctx.container!;
    if (!container.running) {
      container.start({
        image: container.images.base,
        instance: INSTANCE,
        // The api fetches product pages and reaches Neon and the SMTP relay.
        enableInternet: true,
        env: containerEnv(this.env, 'api'),
      });
    }
    await container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS);
    // Migrations plus two Node processes: allow up to 60 s for the first answer.
    const port = container.getTcpPort(SITE_PORT);
    for (let attempt = 0; attempt < 120; attempt++) {
      try {
        const response = await port.fetch('http://container/health', {
          signal: AbortSignal.timeout(2_000),
        });
        if (response.ok) return;
      } catch {
        // Not listening yet.
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new Error('container did not become healthy in time');
  }
}

export class Tick extends DurableObject<Env> {
  async run(scheduledAt: string): Promise<void> {
    const container = this.ctx.container!;
    if (container.running) {
      // The previous tick is still working; skip this one instead of overlapping.
      console.log(JSON.stringify({ tick: scheduledAt, skipped: 'previous tick still running' }));
      return;
    }
    container.start({
      image: container.images.base,
      instance: INSTANCE,
      enableInternet: true,
      env: containerEnv(this.env, 'tick'),
    });
    await container.monitor();
    console.log(JSON.stringify({ tick: scheduledAt, done: true }));
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const headers = new Headers(request.headers);
    headers.set(CLIENT_IP_HEADER, request.headers.get('cf-connecting-ip') ?? '');
    return env.APP.getByName('app').fetch(new Request(request, { headers }));
  },
  async scheduled(controller, env, ctx): Promise<void> {
    ctx.waitUntil(env.TICK.getByName('tick').run(new Date(controller.scheduledTime).toISOString()));
  },
} satisfies ExportedHandler<Env>;
