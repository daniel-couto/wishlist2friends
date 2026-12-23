import type { DomainEvent } from '../../../shared/kernel/domain-event.js';
import {
  DuplicateGtinError,
  DuplicateOfferUrlError,
  type OfferRepository,
  type PricePoint,
  type ProductRepository,
} from '../application/ports/catalog-repositories.js';
import { Offer } from '../domain/offer.js';
import { Product } from '../domain/product.js';

/** Test doubles with the same contract as the Drizzle repositories (no trigram search). */
export class InMemoryProductRepository implements ProductRepository {
  readonly rows = new Map<string, Product>();

  findById(id: string) {
    const p = this.rows.get(id);
    return Promise.resolve(p ? Product.restore(p.snapshot()) : null);
  }
  findByGtin(gtin: string) {
    const p = [...this.rows.values()].find((x) => x.snapshot().gtin === gtin);
    return Promise.resolve(p ? Product.restore(p.snapshot()) : null);
  }
  findByBrandAndMpn(brand: string, mpn: string) {
    return Promise.resolve(
      [...this.rows.values()]
        .filter((p) => {
          const s = p.snapshot();
          return s.normalizedBrand === brand && s.mpn === mpn && !s.mergedIntoId;
        })
        .map((p) => Product.restore(p.snapshot())),
    );
  }
  searchListed(query: string, limit: number) {
    return Promise.resolve(
      [...this.rows.values()]
        .filter((p) => p.isListed && !p.mergedIntoId)
        .filter((p) => p.snapshot().normalizedTitle.includes(query))
        .slice(0, limit)
        .map((p) => Product.restore(p.snapshot())),
    );
  }
  findSimilarTitles() {
    return Promise.resolve([]);
  }
  save(product: Product) {
    const s = product.snapshot();
    if (
      s.gtin &&
      [...this.rows.values()].some((p) => p.id !== s.id && p.snapshot().gtin === s.gtin)
    ) {
      return Promise.reject(new DuplicateGtinError());
    }
    this.rows.set(s.id, Product.restore(s));
    return Promise.resolve();
  }
}

export class InMemoryOfferRepository implements OfferRepository {
  readonly rows = new Map<string, Offer>();
  readonly pricePointRows: PricePoint[] = [];
  readonly events: DomainEvent[] = [];

  findById(id: string) {
    const o = this.rows.get(id);
    return Promise.resolve(o ? Offer.restore(o.snapshot()) : null);
  }
  findByUrl(url: string) {
    const o = [...this.rows.values()].find((x) => x.url === url);
    return Promise.resolve(o ? Offer.restore(o.snapshot()) : null);
  }
  listDue(now: Date, limit: number) {
    return Promise.resolve(
      [...this.rows.values()]
        .filter((o) => o.snapshot().status === 'active' && o.snapshot().nextCheckAt <= now)
        .slice(0, limit)
        .map((o) => Offer.restore(o.snapshot())),
    );
  }
  listByProduct(productId: string) {
    return Promise.resolve(
      [...this.rows.values()]
        .filter((o) => o.productId === productId)
        .map((o) => Offer.restore(o.snapshot())),
    );
  }
  save(offer: Offer, extras: { pricePoint?: PricePoint; events?: DomainEvent[] } = {}) {
    if ([...this.rows.values()].some((o) => o.id !== offer.id && o.url === offer.url)) {
      return Promise.reject(new DuplicateOfferUrlError());
    }
    this.rows.set(offer.id, Offer.restore(offer.snapshot()));
    if (extras.pricePoint) this.pricePointRows.push(extras.pricePoint);
    this.events.push(...(extras.events ?? []));
    return Promise.resolve();
  }
  pricePoints(offerId: string, since: Date) {
    return Promise.resolve(
      this.pricePointRows.filter((p) => p.offerId === offerId && p.capturedAt >= since),
    );
  }
}
