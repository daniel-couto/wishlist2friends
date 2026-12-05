export type Priority = 'low' | 'medium' | 'high';
export type PriceSource = 'store_api' | 'json_ld' | 'open_graph' | 'html_meta' | 'manual';

export interface ItemDetails {
  title: string;
  url: string | null;
  storeDomain: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  currency: string | null;
  priceSource: PriceSource | null;
  priceCapturedAt: Date | null;
  brand: string | null;
  gtin: string | null;
  mpn: string | null;
  sku: string | null;
  priority: Priority;
  desiredQuantity: number;
  note: string | null;
}

export interface WishlistItemProps extends ItemDetails {
  id: string;
  wishlistId: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * A wished product as the owner described it. In Phase 1 it holds a snapshot of the product data;
 * Phase 2 links it to the global catalog (Product/Offer) without changing this shape for clients.
 */
export class WishlistItem {
  private constructor(private props: WishlistItemProps) {}

  static create(
    props: Omit<WishlistItemProps, 'createdAt' | 'updatedAt'>,
    now: Date,
  ): WishlistItem {
    return new WishlistItem({ ...props, createdAt: now, updatedAt: now });
  }

  static restore(props: WishlistItemProps): WishlistItem {
    return new WishlistItem({ ...props });
  }

  get id(): string {
    return this.props.id;
  }
  get wishlistId(): string {
    return this.props.wishlistId;
  }
  get desiredQuantity(): number {
    return this.props.desiredQuantity;
  }
  snapshot(): Readonly<WishlistItemProps> {
    return { ...this.props };
  }

  update(changes: Partial<ItemDetails>, now: Date): void {
    const next = { ...this.props, ...changes, updatedAt: now };
    // Any price edited by hand is a manual price captured now.
    if (changes.priceCents !== undefined || changes.currency !== undefined) {
      next.priceSource = next.priceCents === null ? null : 'manual';
      next.priceCapturedAt = next.priceCents === null ? null : now;
    }
    this.props = next;
  }
}
