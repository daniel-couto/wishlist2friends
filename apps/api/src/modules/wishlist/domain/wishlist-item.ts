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

/** How the item's store link was tied to the global catalog (ADR-0020). */
export interface CatalogLinkInfo {
  offerId: string | null;
  matchMethod: string | null;
  matchConfidence: number | null;
}

export interface WishlistItemProps extends ItemDetails, CatalogLinkInfo {
  id: string;
  wishlistId: string;
  /** E-mail the owner when an offer of this product costs at most this much (item currency). */
  priceAlertBelowCents: number | null;
  /** Last price we alerted about, so the same drop is never e-mailed twice. */
  lastAlertedPriceCents: number | null;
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
    props: Omit<
      WishlistItemProps,
      | 'createdAt'
      | 'updatedAt'
      | keyof CatalogLinkInfo
      | 'priceAlertBelowCents'
      | 'lastAlertedPriceCents'
    > &
      Partial<Pick<WishlistItemProps, 'priceAlertBelowCents'>>,
    now: Date,
  ): WishlistItem {
    return new WishlistItem({
      offerId: null,
      matchMethod: null,
      matchConfidence: null,
      lastAlertedPriceCents: null,
      ...props,
      priceAlertBelowCents: props.priceAlertBelowCents ?? null,
      createdAt: now,
      updatedAt: now,
    });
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
  get url(): string | null {
    return this.props.url;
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

  linkToCatalog(link: CatalogLinkInfo, now: Date): void {
    this.props = { ...this.props, ...link, updatedAt: now };
  }

  setPriceAlert(belowCents: number | null, now: Date): void {
    // A new threshold re-arms the alert.
    this.props = {
      ...this.props,
      priceAlertBelowCents: belowCents,
      lastAlertedPriceCents: null,
      updatedAt: now,
    };
  }

  /** True when a drop to `priceCents` should be e-mailed (threshold met, not alerted yet). */
  wantsAlertAt(priceCents: number): boolean {
    const { priceAlertBelowCents: limit, lastAlertedPriceCents: last } = this.props;
    return limit !== null && priceCents <= limit && (last === null || priceCents < last);
  }

  markAlerted(priceCents: number, now: Date): void {
    this.props = { ...this.props, lastAlertedPriceCents: priceCents, updatedAt: now };
  }
}
