import { Global, Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { DomainRateLimiter } from './domain-rate-limiter.js';
import { IMAGE_SIGNER, ImageUrlSigner } from './image-signer.js';
import { RobotsPolicy } from './robots-policy.js';
import { SafeHttpClient } from './safe-http-client.js';

export const BOT_AGENT_TOKEN = 'Wishlist2FriendsBot';

/** Outbound HTTP building blocks shared by extraction and the image proxy. */
@Global()
@Module({
  providers: [
    {
      provide: SafeHttpClient,
      inject: [ENV],
      useFactory: (env: Env) =>
        new SafeHttpClient({ userAgent: `${BOT_AGENT_TOKEN}/0.1 (+${env.BOT_INFO_URL})` }),
    },
    {
      provide: RobotsPolicy,
      inject: [SafeHttpClient],
      useFactory: (http: SafeHttpClient) => new RobotsPolicy(http, BOT_AGENT_TOKEN),
    },
    // One request per domain every 2 s; a user waits at most 5 s for their turn.
    { provide: DomainRateLimiter, useFactory: () => new DomainRateLimiter(2_000, 5_000) },
    {
      provide: IMAGE_SIGNER,
      inject: [ENV],
      useFactory: (env: Env) => new ImageUrlSigner(env.IMAGE_SIGNING_SECRET),
    },
  ],
  exports: [SafeHttpClient, RobotsPolicy, DomainRateLimiter, IMAGE_SIGNER],
})
export class NetModule {}
