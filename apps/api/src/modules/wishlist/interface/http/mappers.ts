import type {
  SharedItem,
  Wishlist as WishlistDto,
  WishlistItem as WishlistItemDto,
} from '@w2f/contracts';
import type { ImageUrlSigner } from '../../../../shared/net/image-signer.js';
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
): SharedItem {
  const { wishlistId: _drop, ...rest } = toItemDto(i, signer);
  return { ...rest, reservedQuantity, myReservedQuantity };
}
