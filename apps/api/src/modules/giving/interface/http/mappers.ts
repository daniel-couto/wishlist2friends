import type { GiftIdea } from '@w2f/contracts';
import type { ImageUrlSigner } from '../../../../shared/net/image-signer.js';
import type { FriendWish } from '../../application/ports.js';

export function toGiftIdeaDto(w: FriendWish, signer: ImageUrlSigner): GiftIdea {
  const { imageUrl, price, ...rest } = w;
  return {
    ...rest,
    imageProxyUrl: signer.proxyPath(imageUrl),
    price: price && { ...price, checkedAt: price.checkedAt?.toISOString() ?? null },
  };
}
