import type { DomainEvent } from '../../../shared/kernel/domain-event.js';
import type { PriceDrop } from '../domain/offer.js';

/** Published when a monitored offer's price falls (consumed by price alerts). */
export const PRICE_DROPPED = 'catalog.price_dropped';
export type PriceDroppedEvent = DomainEvent<PriceDrop>;
