import type { Offer } from '../domain/offer.js';
import type { OfferRepository, PricePoint } from './ports/catalog-repositories.js';

const HISTORY_DAYS = 180;

/** Price history of one offer for the chart. Product data only: nothing personal. */
export class GetPriceHistory {
  constructor(
    private readonly offers: OfferRepository,
    private readonly now: () => Date,
  ) {}

  async execute(offerId: string): Promise<{ offer: Offer; points: PricePoint[] } | null> {
    const offer = await this.offers.findById(offerId);
    if (!offer) return null;
    const since = new Date(this.now().getTime() - HISTORY_DAYS * 86_400_000);
    return { offer, points: await this.offers.pricePoints(offerId, since) };
  }
}
