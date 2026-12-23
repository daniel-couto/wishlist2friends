import type { DomainEvent } from '../../../../shared/kernel/domain-event.js';
import type { Availability, Offer, PriceSource } from '../../domain/offer.js';
import type { Product } from '../../domain/product.js';

export interface PricePoint {
  id: string;
  offerId: string;
  priceCents: number;
  currency: string;
  availability: Availability;
  source: PriceSource;
  capturedAt: Date;
}

export interface ProductRepository {
  findById(id: string): Promise<Product | null>;
  findByGtin(gtin: string): Promise<Product | null>;
  findByBrandAndMpn(normalizedBrand: string, mpn: string): Promise<Product[]>;
  /**
   * Autocomplete over listed products: every word of the query starts a word of the title, or the
   * title contains something similar (typos). Best matches first; merged products excluded.
   */
  searchListed(normalizedQuery: string, limit: number): Promise<Product[]>;
  /** pg_trgm similarity on the normalized title; merged and unlisted products excluded. */
  findSimilarTitles(
    normalizedTitle: string,
    minSimilarity: number,
    limit: number,
  ): Promise<{ product: Product; similarity: number }[]>;
  /** Inserts or updates. Rejects with DuplicateGtinError when another product has the GTIN. */
  save(product: Product): Promise<void>;
}

export interface OfferRepository {
  findById(id: string): Promise<Offer | null>;
  findByUrl(url: string): Promise<Offer | null>;
  /** Active offers whose next check is due, oldest first. */
  listDue(now: Date, limit: number): Promise<Offer[]>;
  listByProduct(productId: string): Promise<Offer[]>;
  /**
   * Saves the offer, its new price point and its events in one transaction (outbox).
   * Rejects with DuplicateOfferUrlError when inserting a URL that already exists.
   */
  save(offer: Offer, extras?: { pricePoint?: PricePoint; events?: DomainEvent[] }): Promise<void>;
  pricePoints(offerId: string, since: Date): Promise<PricePoint[]>;
}

export class DuplicateGtinError extends Error {
  constructor() {
    super('A product with this GTIN already exists');
    this.name = 'DuplicateGtinError';
  }
}

export class DuplicateOfferUrlError extends Error {
  constructor() {
    super('An offer with this URL already exists');
    this.name = 'DuplicateOfferUrlError';
  }
}

export const PRODUCT_REPOSITORY = Symbol('ProductRepository');
export const OFFER_REPOSITORY = Symbol('OfferRepository');
