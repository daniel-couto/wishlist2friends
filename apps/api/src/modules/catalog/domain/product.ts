import { normalizeBrand, normalizeMpn, normalizeTitle, parseGtin } from '@w2f/domain';

/** Store-independent facts about a product, as read from a page or typed by a user. */
export interface ProductFacts {
  title: string;
  brand: string | null;
  gtin: string | null;
  mpn: string | null;
  imageUrl: string | null;
}

export interface ProductProps {
  id: string;
  title: string;
  normalizedTitle: string;
  brand: string | null;
  normalizedBrand: string | null;
  /** GTIN-14, only when the check digit is valid. */
  gtin: string | null;
  /** Upper-case letters and digits only. */
  mpn: string | null;
  imageUrl: string | null;
  /** Set when an admin merged this product into another one; reads follow the pointer. */
  mergedIntoId: string | null;
  /**
   * When title, brand and image were first read from a store page by our server. Null means they
   * were typed by a user: such a product is never shown to other people (ADR-0041).
   */
  listedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Matching keys derived from facts. Invalid GTINs are dropped rather than trusted. */
export function matchingKeys(facts: Pick<ProductFacts, 'title' | 'brand' | 'gtin' | 'mpn'>) {
  const gtin = facts.gtin ? parseGtin(facts.gtin) : null;
  const brand = facts.brand ? normalizeBrand(facts.brand) : '';
  const mpn = facts.mpn ? normalizeMpn(facts.mpn) : '';
  return {
    gtin: gtin?.ok ? (gtin.value as string) : null,
    normalizedBrand: brand || null,
    mpn: mpn || null,
    normalizedTitle: normalizeTitle(facts.title),
  };
}

/** A canonical product in the global catalog, independent of any store (prompt §4.1). */
export class Product {
  private constructor(private props: ProductProps) {}

  static create(id: string, facts: ProductFacts, now: Date): Product {
    const keys = matchingKeys(facts);
    return new Product({
      id,
      title: facts.title.trim(),
      normalizedTitle: keys.normalizedTitle,
      brand: facts.brand?.trim() || null,
      normalizedBrand: keys.normalizedBrand,
      gtin: keys.gtin,
      mpn: keys.mpn,
      imageUrl: facts.imageUrl,
      mergedIntoId: null,
      listedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: ProductProps): Product {
    return new Product({ ...props });
  }

  get id(): string {
    return this.props.id;
  }
  get mergedIntoId(): string | null {
    return this.props.mergedIntoId;
  }
  get isListed(): boolean {
    return this.props.listedAt !== null;
  }
  snapshot(): Readonly<ProductProps> {
    return { ...this.props };
  }

  /** Replaces typed text with what a store page says, once. Identifiers are kept (they matched). */
  list(page: ProductFacts, now: Date): void {
    if (this.isListed) return;
    const { normalizedTitle, normalizedBrand } = matchingKeys(page);
    this.props = {
      ...this.props,
      title: page.title.trim(),
      normalizedTitle,
      brand: page.brand?.trim() || null,
      normalizedBrand,
      imageUrl: page.imageUrl,
      listedAt: now,
      updatedAt: now,
    };
  }

  /**
   * Fills identifiers we did not know yet; never overwrites known ones (they matched). A listed
   * product is public, so its brand and image never come from these (possibly typed) facts.
   */
  enrich(facts: ProductFacts, now: Date): void {
    const keys = matchingKeys(facts);
    const p = this.props;
    const next = {
      gtin: p.gtin ?? keys.gtin,
      mpn: p.mpn ?? keys.mpn,
      ...(this.isListed
        ? {}
        : {
            normalizedBrand: p.normalizedBrand ?? keys.normalizedBrand,
            brand: p.brand ?? (facts.brand?.trim() || null),
            imageUrl: p.imageUrl ?? facts.imageUrl,
          }),
    };
    if (Object.entries(next).some(([k, v]) => p[k as keyof typeof next] !== v)) {
      this.props = { ...p, ...next, updatedAt: now };
    }
  }

  mergeInto(targetId: string, now: Date): void {
    if (targetId === this.props.id) throw new Error('cannot merge a product into itself');
    this.props = { ...this.props, mergedIntoId: targetId, updatedAt: now };
  }
}
