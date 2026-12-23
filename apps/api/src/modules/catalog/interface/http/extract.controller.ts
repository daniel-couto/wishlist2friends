import { Body, Controller, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { ExtractRequestSchema, type ExtractRequest, type ProductPreview } from '@w2f/contracts';
import type { ExtractedField, ExtractedProduct } from '@w2f/extractors';
import { FixedWindowLimiter } from '../../../../shared/http/fixed-window-limiter.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { IMAGE_SIGNER, type ImageUrlSigner } from '../../../../shared/net/image-signer.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import type { CatalogMatch } from '../../application/catalog-matching.js';
import { MatchProduct } from '../../application/match-product.js';
import { RecentPages } from '../../application/recent-pages.js';
import {
  ExtractProductFromUrl,
  type ExtractProductError,
} from '../../application/extract-product.js';

const ERRORS: Record<ExtractProductError['kind'], { status: number; title: string }> = {
  invalid_url: { status: 400, title: 'Link inválido' },
  blocked_destination: { status: 400, title: 'Este endereço não pode ser consultado' },
  collection_disabled: { status: 422, title: 'A coleta automática está desligada para esta loja' },
  robots_disallowed: { status: 422, title: 'A loja não permite leitura automática desta página' },
  rate_limited: {
    status: 429,
    title: 'Muitas consultas a esta loja agora; tente em alguns segundos',
  },
  unreachable: { status: 502, title: 'Não conseguimos abrir a página da loja' },
  not_a_page: { status: 422, title: 'O link não aponta para uma página de produto' },
};

const f = <T>(field: ExtractedField<T> | undefined) =>
  field ? { value: field.value, source: field.source } : null;

export function toPreviewDto(
  p: { url: string; storeDomain: string; product: ExtractedProduct; extractedAt: Date },
  signer: ImageUrlSigner,
  match: CatalogMatch | null = null,
): ProductPreview {
  return {
    url: p.url,
    storeDomain: p.storeDomain,
    extractedAt: p.extractedAt.toISOString(),
    title: f(p.product.title),
    imageUrl: f(p.product.imageUrl),
    imageProxyUrl: signer.proxyPath(p.product.imageUrl?.value),
    brand: f(p.product.brand),
    priceCents: f(p.product.priceCents),
    currency: f(p.product.currency),
    availability: f(p.product.availability),
    gtin: f(p.product.gtin),
    mpn: f(p.product.mpn),
    sku: f(p.product.sku),
    catalogMatch: match && {
      productId: match.product.id,
      title: match.product.snapshot().title,
      imageProxyUrl: signer.proxyPath(match.product.snapshot().imageUrl),
      method: match.method as 'gtin' | 'brand_mpn' | 'same_url' | 'title_similarity',
      confidence: match.confidence,
      needsConfirmation: match.needsConfirmation,
    },
  };
}

/** "Paste a link" preview. Signed-in users only, 20 extractions per minute each. */
@Controller('v1/extract')
@UseGuards(AuthGuard)
export class ExtractController {
  private readonly limiter = new FixedWindowLimiter(20, 60_000);

  constructor(
    private readonly extract: ExtractProductFromUrl,
    private readonly match: MatchProduct,
    private readonly pages: RecentPages,
    @Inject(IMAGE_SIGNER) private readonly signer: ImageUrlSigner,
  ) {}

  @Post()
  @HttpCode(200)
  async preview(
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(ExtractRequestSchema)) body: ExtractRequest,
  ): Promise<ProductPreview> {
    if (!this.limiter.hit(user.id)) {
      throw new ProblemException({
        type: 'rate_limited',
        title: 'Muitas consultas; aguarde um minuto',
        status: 429,
      });
    }
    const result = await this.extract.execute(body.url);
    if (result.ok) {
      const { product, url } = result.value;
      this.pages.remember(url, product);
      const match = product.title
        ? await this.match.execute(
            url,
            {
              title: product.title.value,
              brand: product.brand?.value ?? null,
              gtin: product.gtin?.value ?? null,
              mpn: product.mpn?.value ?? null,
              imageUrl: product.imageUrl?.value ?? null,
            },
            product.priceCents?.value ?? null,
          )
        : null;
      return toPreviewDto(result.value, this.signer, match);
    }
    const e = ERRORS[result.error.kind];
    throw new ProblemException({ type: result.error.kind, title: e.title, status: e.status });
  }
}
