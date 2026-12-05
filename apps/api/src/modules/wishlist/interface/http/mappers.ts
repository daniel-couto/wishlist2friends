import type {
  MatchMethod,
  SharedWishlist,
  OfferSummary as OfferSummaryDto,
  SharedItem,
  Wishlist as WishlistDto,
  WishlistItem as WishlistItemDto,
} from '@w2f/contracts';
import type { ImageUrlSigner } from '../../../../shared/net/image-signer.js';
import type { OfferSummary } from '../../application/ports/repositories.js';
import type { SharedView } from '../../application/wishlist-queries.js';
import type { WishlistItem } from '../../domain/wishlist-item.js';
import type { Wishlist } from '../../domain/wishlist.js';

export function toWishlistDto(w: Wishlist, itemCount: number): WishlistDto {
  const s = w.snapshot();
  return {
    id: s.id,
    title: s.title,
    description: s.description,
    visibility: s.visibility,
    shareToken: s.visibility === 'link' ? s.shareToken : null,
    allowIndexing: s.allowIndexing,
    revealReservationsToOwner: s.revealReservationsToOwner,
    itemCount,
    suspended: s.suspendedAt !== null,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  };
}

export function toItemDto(i: WishlistItem, signer: ImageUrlSigner): WishlistItemDto {
  const s = i.snapshot();
  return {
    id: s.id,
    wishlistId: s.wishlistId,
    title: s.title,
    url: s.url,
    imageUrl: s.imageUrl,
    imageProxyUrl: signer.proxyPath(s.imageUrl),
    storeDomain: s.storeDomain,
    priceCents: s.priceCents,
    currency: s.currency,
    priceSource: s.priceSource,
    priceCapturedAt: s.priceCapturedAt?.toISOString() ?? null,
    brand: s.brand,
    gtin: s.gtin,
    mpn: s.mpn,
    sku: s.sku,
    priority: s.priority,
    desiredQuantity: s.desiredQuantity,
    note: s.note,
    offerId: s.offerId,
    matchMethod: s.matchMethod as MatchMethod | null,
    priceAlertBelowCents: s.priceAlertBelowCents,
    position: s.position,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  };
}

export function toSharedItemDto(
  i: WishlistItem,
  signer: ImageUrlSigner,
  reservedQuantity: number,
  myReservedQuantity: number,
  offers: OfferSummary[],
): SharedItem {
  const {
    wishlistId: _list,
    priceAlertBelowCents: _alert,
    matchMethod: _match,
    ...rest
  } = toItemDto(i, signer);
  return { ...rest, reservedQuantity, myReservedQuantity, offers: offers.map(toOfferDto) };
}

export function toOfferDto(o: OfferSummary): OfferSummaryDto {
  return { ...o, lastCheckedAt: o.lastCheckedAt?.toISOString() ?? null };
}

export function toSharedWishlistDto(view: SharedView, signer: ImageUrlSigner): SharedWishlist {
  const s = view.wishlist.snapshot();
  return {
    title: s.title,
    description: s.description,
    ownerName: view.ownerName,
    allowIndexing: s.allowIndexing,
    viewerIsOwner: view.viewerIsOwner,
    items: view.items.map((x) =>
      toSharedItemDto(x.item, signer, x.reservedQuantity, x.myReservedQuantity, x.offers),
    ),
  };
}
