import { Controller, Get, Header, Param, ParseUUIDPipe } from '@nestjs/common';
import type { PriceHistory } from '@w2f/contracts';
import { ProblemException } from '../../../../shared/http/problem.js';
import { GetPriceHistory } from '../../application/get-price-history.js';

/** Product price data only (no personal data), so it needs no session. */
@Controller('v1/offers')
export class OffersController {
  constructor(private readonly history: GetPriceHistory) {}

  @Get(':offerId/price-history')
  @Header('cache-control', 'public, max-age=600')
  async priceHistory(
    @Param('offerId', new ParseUUIDPipe()) offerId: string,
  ): Promise<PriceHistory> {
    const result = await this.history.execute(offerId);
    if (!result)
      throw new ProblemException({
        type: 'not_found',
        title: 'Oferta não encontrada',
        status: 404,
      });
    const o = result.offer.snapshot();
    return {
      offer: {
        offerId: o.id,
        storeDomain: o.storeDomain,
        url: o.url,
        priceCents: o.priceCents,
        currency: o.currency,
        availability: o.availability,
        monitored: o.status === 'active',
        lastCheckedAt: o.lastCheckedAt?.toISOString() ?? null,
      },
      points: result.points.map((p) => ({
        priceCents: p.priceCents,
        currency: p.currency,
        availability: p.availability,
        capturedAt: p.capturedAt.toISOString(),
      })),
    };
  }
}
