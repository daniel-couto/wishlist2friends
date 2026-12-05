import { Controller, Get, Inject, Query, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { ProblemException } from '../http/problem.js';
import { IMAGE_SIGNER, type ImageUrlSigner } from './image-signer.js';
import { SafeFetchError, SafeHttpClient } from './safe-http-client.js';

// SVG is excluded on purpose: it can carry scripts.
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

/**
 * Serves third-party product images from our origin: the viewer's IP and cookies never reach
 * the store, and responses are cacheable by Cloudflare. Only signed URLs are fetched.
 */
@Controller('v1/images')
export class ImagesController {
  constructor(
    private readonly http: SafeHttpClient,
    @Inject(IMAGE_SIGNER) private readonly signer: ImageUrlSigner,
  ) {}

  @Get()
  async proxy(
    @Query('u') u: string | undefined,
    @Query('s') s: string | undefined,
    @Res() reply: FastifyReply,
  ) {
    const url = u && s ? this.signer.verify(u, s) : null;
    if (!url)
      throw new ProblemException({ type: 'not_found', title: 'Image not found', status: 404 });
    try {
      const res = await this.http.fetch(url, {
        accept: IMAGE_TYPES,
        maxBytes: 5 * 1024 * 1024,
        timeoutMs: 8_000,
      });
      return reply
        .status(200)
        .header('content-type', res.contentType)
        .header('cache-control', 'public, max-age=86400, stale-while-revalidate=604800')
        .header('x-content-type-options', 'nosniff')
        .header('content-security-policy', "default-src 'none'; sandbox")
        .send(res.body);
    } catch (e) {
      if (e instanceof SafeFetchError) {
        throw new ProblemException({
          type: 'image_unavailable',
          title: 'Image unavailable',
          status: 502,
        });
      }
      throw e;
    }
  }
}
