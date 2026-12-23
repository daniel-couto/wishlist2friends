import { err, ok, type Result } from '@w2f/domain';
import type { Clock, IdGenerator } from '../../../shared/kernel/clock.js';
import { Product } from '../domain/product.js';
import { canonicalProduct } from './catalog-matching.js';
import type { OfferRepository, ProductRepository } from './ports/catalog-repositories.js';

export type ProductAdminError = { kind: 'not_found' } | { kind: 'same_product' };

/**
 * Maintainer-only corrections of the catalog (prompt §6): merge duplicates, split an offer that
 * was linked to the wrong product. History (offers, price points) is preserved; wishlist items
 * follow their offer, so they move with it.
 */
export class ProductAdmin {
  constructor(
    private readonly products: ProductRepository,
    private readonly offers: OfferRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async merge(
    sourceId: string,
    targetId: string,
  ): Promise<Result<{ productId: string }, ProductAdminError>> {
    const source = await canonicalProduct(this.products, sourceId);
    const target = await canonicalProduct(this.products, targetId);
    if (!source || !target) return err({ kind: 'not_found' });
    if (source.id === target.id) return err({ kind: 'same_product' });
    const now = this.clock.now();
    for (const offer of await this.offers.listByProduct(source.id)) {
      offer.moveToProduct(target.id, now);
      await this.offers.save(offer);
    }
    target.enrich({ ...source.snapshot() }, now);
    source.mergeInto(target.id, now);
    // Identifiers stay unique on the surviving product.
    const sourceProps = source.snapshot();
    await this.products.save(Product.restore({ ...sourceProps, gtin: null }));
    await this.products.save(target);
    return ok({ productId: target.id });
  }

  async splitOffer(offerId: string): Promise<Result<{ productId: string }, ProductAdminError>> {
    const offer = await this.offers.findById(offerId);
    const current = offer && (await canonicalProduct(this.products, offer.productId));
    if (!offer || !current) return err({ kind: 'not_found' });
    const now = this.clock.now();
    const p = current.snapshot();
    // The split product keeps the title but none of the identifiers that caused the bad link.
    const facts = { title: p.title, brand: p.brand, gtin: null, mpn: null, imageUrl: p.imageUrl };
    const product = Product.create(this.ids.next(), facts, now);
    if (current.isListed) product.list(facts, now);
    await this.products.save(product);
    offer.moveToProduct(product.id, now);
    await this.offers.save(offer);
    return ok({ productId: product.id });
  }
}
