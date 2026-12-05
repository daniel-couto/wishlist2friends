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
  snapshot(): Readonly<ProductProps> {
    return { ...this.props };
  }

  /** Fills identifiers we did not know yet; never overwrites known ones (they matched). */
  enrich(facts: ProductFacts, now: Date): void {
    const keys = matchingKeys(facts);
    const p = this.props;
    const next = {
      gtin: p.gtin ?? keys.gtin,
      mpn: p.mpn ?? keys.mpn,
      normalizedBrand: p.normalizedBrand ?? keys.normalizedBrand,
      brand: p.brand ?? (facts.brand?.trim() || null),
      imageUrl: p.imageUrl ?? facts.imageUrl,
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
