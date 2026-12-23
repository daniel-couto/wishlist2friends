import { Body, Controller, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import {
  ProductSearchRequestSchema,
  type ProductSearchRequest,
  type ProductSearchResult,
} from '@w2f/contracts';
import { FixedWindowLimiter } from '../../../../shared/http/fixed-window-limiter.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { IMAGE_SIGNER, type ImageUrlSigner } from '../../../../shared/net/image-signer.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { SearchProducts } from '../../application/search-products.js';

/**
 * Autocomplete while typing. POST, so the text (which may turn into a personal description) stays
 * out of URLs and therefore out of access logs.
 */
@Controller('v1/products')
@UseGuards(AuthGuard)
export class ProductsController {
  private readonly limiter = new FixedWindowLimiter(120, 60_000);

  constructor(
    private readonly searchProducts: SearchProducts,
    @Inject(IMAGE_SIGNER) private readonly signer: ImageUrlSigner,
  ) {}

  @Post('search')
  @HttpCode(200)
  async search(
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(ProductSearchRequestSchema)) body: ProductSearchRequest,
  ): Promise<ProductSearchResult> {
    if (!this.limiter.hit(user.id)) {
      throw new ProblemException({
        type: 'rate_limited',
        title: 'Muitas consultas; aguarde um minuto',
        status: 429,
      });
    }
    const found = await this.searchProducts.execute(body.query);
    return {
      items: found.map(({ product, offer }) => {
        const p = product.snapshot();
        const o = offer.snapshot();
        return {
          productId: p.id,
          title: p.title,
          brand: p.brand,
          imageUrl: p.imageUrl,
          imageProxyUrl: this.signer.proxyPath(p.imageUrl),
          url: o.url,
          storeDomain: o.storeDomain,
        };
      }),
    };
  }
}
