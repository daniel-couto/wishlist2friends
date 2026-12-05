export type Availability = 'in_stock' | 'out_of_stock' | 'preorder' | 'unknown';
export type PriceSource = 'store_api' | 'json_ld' | 'open_graph' | 'html_meta' | 'manual';
export type OfferStatus = 'active' | 'unmonitorable';

export interface PriceObservation {
  priceCents: number | null;
  currency: string | null;
  availability: Availability;
  source: PriceSource;
}

export interface OfferProps {
  id: string;
  productId: string;
  storeDomain: string;
  url: string;
  priceCents: number | null;
  currency: string | null;
  availability: Availability;
  priceSource: PriceSource | null;
  status: OfferStatus;
  /** Why monitoring stopped (robots, collection disabled, repeated failures). */
  statusReason: string | null;
  consecutiveFailures: number;
  lastCheckedAt: Date | null;
  nextCheckAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface PriceDrop {
  offerId: string;
  productId: string;
  fromCents: number;
  toCents: number;
  currency: string;
}

const HOUR = 3_600_000;
/** Normal cadence: once a day per offer keeps us far below any store's rate limits. */
export const CHECK_INTERVAL_MS = 24 * HOUR;
const MAX_BACKOFF_MS = 7 * 24 * HOUR;
/** After this many failures in a row we stop and show the last known price with its date. */
export const MAX_CONSECUTIVE_FAILURES = 5;

/** Spreads checks so offers created together do not all run in the same minute. */
function jitter(ms: number, random: number): number {
  return Math.round(ms * (0.9 + 0.2 * random));
}

/** A product sold by one store at one URL, with its last known price (prompt §4.1). */
export class Offer {
  private constructor(private props: OfferProps) {}

  static create(
    input: { id: string; productId: string; storeDomain: string; url: string },
    observation: PriceObservation | null,
    now: Date,
    random = Math.random(),
  ): Offer {
    return new Offer({
      ...input,
      priceCents: observation?.priceCents ?? null,
      currency: observation?.priceCents != null ? observation.currency : null,
      availability: observation?.availability ?? 'unknown',
      priceSource: observation?.priceCents != null ? observation.source : null,
      status: 'active',
      statusReason: null,
      consecutiveFailures: 0,
      lastCheckedAt: observation ? now : null,
      // Without a store-read price (e.g. typed by hand), check the page soon.
      nextCheckAt: observation ? new Date(now.getTime() + jitter(CHECK_INTERVAL_MS, random)) : now,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: OfferProps): Offer {
    return new Offer({ ...props });
  }

  get id(): string {
    return this.props.id;
  }
  get productId(): string {
    return this.props.productId;
  }
  get url(): string {
    return this.props.url;
  }
  snapshot(): Readonly<OfferProps> {
    return { ...this.props };
  }

  /**
   * Records a successful check. Returns the drop when the price fell in the same currency, so the
   * caller can publish a PriceDropped event in the same transaction.
   */
  recordCheck(observation: PriceObservation, now: Date, random = Math.random()): PriceDrop | null {
    const before = this.props;
    const hasPrice = observation.priceCents != null && observation.currency != null;
    const drop =
      hasPrice &&
      before.priceCents != null &&
      before.currency === observation.currency &&
      observation.priceCents! < before.priceCents
        ? {
            offerId: before.id,
            productId: before.productId,
            fromCents: before.priceCents,
            toCents: observation.priceCents!,
            currency: observation.currency!,
          }
        : null;
    this.props = {
      ...before,
      // A page without a price keeps the last known one (shown with its date).
      priceCents: hasPrice ? observation.priceCents : before.priceCents,
      currency: hasPrice ? observation.currency : before.currency,
      priceSource: hasPrice ? observation.source : before.priceSource,
      availability: observation.availability,
      consecutiveFailures: 0,
      status: 'active',
      statusReason: null,
      lastCheckedAt: now,
      nextCheckAt: new Date(now.getTime() + jitter(CHECK_INTERVAL_MS, random)),
      updatedAt: now,
    };
    return drop;
  }

  /**
   * Records a failed check. `permanent` failures (robots.txt, collection disabled) stop
   * monitoring at once; others back off exponentially (with jitter) until the failure limit.
   */
  recordFailure(reason: string, permanent: boolean, now: Date, random = Math.random()): void {
    const failures = this.props.consecutiveFailures + 1;
    const stop = permanent || failures >= MAX_CONSECUTIVE_FAILURES;
    const backoff = Math.min(MAX_BACKOFF_MS, 2 ** failures * HOUR);
    this.props = {
      ...this.props,
      consecutiveFailures: failures,
      status: stop ? 'unmonitorable' : 'active',
      statusReason: stop ? reason : null,
      nextCheckAt: new Date(now.getTime() + jitter(stop ? MAX_BACKOFF_MS : backoff, random)),
      updatedAt: now,
    };
  }

  moveToProduct(productId: string, now: Date): void {
    this.props = { ...this.props, productId, updatedAt: now };
  }
}
