import { err, ok, type Result } from '@w2f/domain';
import { normalizeProductUrl, storeDomainOf } from '@w2f/extractors';
import type { Clock, IdGenerator, TokenGenerator } from '../../../shared/kernel/clock.js';
import {
  WishlistItem,
  type ItemDetails,
  type PriceSource,
  type Priority,
} from '../domain/wishlist-item.js';
import { Wishlist, type Visibility } from '../domain/wishlist.js';
import { notFound, type WishlistError } from './errors.js';
import type { WishlistItemRepository, WishlistRepository } from './ports/repositories.js';

export const MAX_ITEMS_PER_LIST = 500;

export interface AddItemInput {
  title: string;
  url?: string | null;
  imageUrl?: string | null;
  priceCents?: number | null;
  currency?: string | null;
  priceSource?: PriceSource;
  brand?: string | null;
  gtin?: string | null;
  mpn?: string | null;
  sku?: string | null;
  priority: Priority;
  desiredQuantity: number;
  note?: string | null;
}

/**
 * Owner-side write use cases. Every method loads the list and checks ownership first;
 * a list the caller does not own is reported as not found.
 */
export class WishlistCommands {
  constructor(
    private readonly lists: WishlistRepository,
    private readonly items: WishlistItemRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly tokens: TokenGenerator,
  ) {}

  async create(
    ownerId: string,
    input: { title: string; description?: string; visibility: Visibility },
  ): Promise<Wishlist> {
    const wishlist = Wishlist.create({
      id: this.ids.next(),
      ownerId,
      title: input.title,
      description: input.description ?? null,
      visibility: input.visibility,
      now: this.clock.now(),
      newShareToken: () => this.tokens.next(),
    });
    await this.lists.save(wishlist);
    return wishlist;
  }

  async update(
    ownerId: string,
    wishlistId: string,
    changes: Parameters<Wishlist['update']>[0],
  ): Promise<Result<Wishlist, WishlistError>> {
    const wishlist = await this.owned(ownerId, wishlistId);
    if (!wishlist) return err(notFound);
    wishlist.update(changes, this.clock.now(), () => this.tokens.next());
    await this.lists.save(wishlist);
    return ok(wishlist);
  }

  async rotateShareLink(
    ownerId: string,
    wishlistId: string,
  ): Promise<Result<Wishlist, WishlistError>> {
    const wishlist = await this.owned(ownerId, wishlistId);
    if (!wishlist) return err(notFound);
    wishlist.rotateShareToken(this.clock.now(), () => this.tokens.next());
    await this.lists.save(wishlist);
    return ok(wishlist);
  }

  async delete(ownerId: string, wishlistId: string): Promise<Result<void, WishlistError>> {
    const wishlist = await this.owned(ownerId, wishlistId);
    if (!wishlist) return err(notFound);
    await this.lists.delete(wishlist.id);
    return ok(undefined);
  }

  async addItem(
    ownerId: string,
    wishlistId: string,
    input: AddItemInput,
  ): Promise<Result<WishlistItem, WishlistError>> {
    const wishlist = await this.owned(ownerId, wishlistId);
    if (!wishlist) return err(notFound);
    if ((await this.lists.countItems(wishlistId)) >= MAX_ITEMS_PER_LIST)
      return err({ kind: 'too_many_items' });

    const now = this.clock.now();
    const url = input.url ? normalizeProductUrl(input.url) : null;
    const hasPrice = input.priceCents != null && input.currency != null;
    const details: ItemDetails = {
      title: input.title.trim(),
      url,
      storeDomain: url ? storeDomainOf(url) : null,
      imageUrl: input.imageUrl ?? null,
      priceCents: hasPrice ? input.priceCents! : null,
      currency: hasPrice ? input.currency! : null,
      priceSource: hasPrice ? (input.priceSource ?? 'manual') : null,
      priceCapturedAt: hasPrice ? now : null,
      brand: input.brand?.trim() || null,
      gtin: input.gtin?.trim() || null,
      mpn: input.mpn?.trim() || null,
      sku: input.sku?.trim() || null,
      priority: input.priority,
      desiredQuantity: input.desiredQuantity,
      note: input.note?.trim() || null,
    };
    const item = WishlistItem.create(
      {
        id: this.ids.next(),
        wishlistId,
        position: await this.items.nextPosition(wishlistId),
        ...details,
      },
      now,
    );
    await this.items.save(item);
    return ok(item);
  }

  async updateItem(
    ownerId: string,
    wishlistId: string,
    itemId: string,
    changes: Partial<Omit<ItemDetails, 'storeDomain' | 'priceSource' | 'priceCapturedAt'>>,
  ): Promise<Result<WishlistItem, WishlistError>> {
    const item = await this.ownedItem(ownerId, wishlistId, itemId);
    if (!item) return err(notFound);
    const patch: Partial<ItemDetails> = { ...changes };
    if (changes.url !== undefined) {
      patch.url = changes.url ? normalizeProductUrl(changes.url) : null;
      patch.storeDomain = patch.url ? storeDomainOf(patch.url) : null;
    }
    item.update(patch, this.clock.now());
    await this.items.save(item);
    return ok(item);
  }

  async removeItem(
    ownerId: string,
    wishlistId: string,
    itemId: string,
  ): Promise<Result<void, WishlistError>> {
    const item = await this.ownedItem(ownerId, wishlistId, itemId);
    if (!item) return err(notFound);
    await this.items.delete(item.id);
    return ok(undefined);
  }

  private async owned(ownerId: string, wishlistId: string): Promise<Wishlist | null> {
    const wishlist = await this.lists.findById(wishlistId);
    return wishlist?.isOwnedBy(ownerId) ? wishlist : null;
  }

  private async ownedItem(
    ownerId: string,
    wishlistId: string,
    itemId: string,
  ): Promise<WishlistItem | null> {
    if (!(await this.owned(ownerId, wishlistId))) return null;
    const item = await this.items.findById(itemId);
    return item?.wishlistId === wishlistId ? item : null;
  }
}
