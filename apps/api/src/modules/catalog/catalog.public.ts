/**
 * The catalog module's public API: the only catalog files other modules may import
 * (besides table definitions). Enforced by dependency-cruiser.
 */
export { LinkToCatalog, type CatalogLink, type LinkInput } from './application/link-to-catalog.js';
export { PRICE_DROPPED, type PriceDroppedEvent } from './application/catalog-events.js';
export { RefreshOfferPrices, type RefreshReport } from './application/refresh-offer-prices.js';
