import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Image proxy URLs are signed so the proxy only fetches image URLs that the api itself produced
 * (from extraction or from saved items). Without a signature the proxy would be an open relay.
 */
export class ImageUrlSigner {
  constructor(private readonly secret: string) {}

  /** Same-origin path served by ImagesController. */
  proxyPath(imageUrl: string | null | undefined): string | null {
    if (!imageUrl) return null;
    const u = Buffer.from(imageUrl, 'utf8').toString('base64url');
    return `/v1/images?u=${u}&s=${this.sign(imageUrl)}`;
  }

  /** Returns the original URL when the signature is valid. */
  verify(encodedUrl: string, signature: string): string | null {
    let url: string;
    try {
      url = Buffer.from(encodedUrl, 'base64url').toString('utf8');
    } catch {
      return null;
    }
    const expected = Buffer.from(this.sign(url));
    const given = Buffer.from(signature);
    return expected.length === given.length && timingSafeEqual(expected, given) ? url : null;
  }

  private sign(url: string): string {
    return createHmac('sha256', this.secret).update(url).digest('base64url').slice(0, 32);
  }
}

export const IMAGE_SIGNER = Symbol('ImageUrlSigner');
