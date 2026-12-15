import { err, ok, type Result } from '@w2f/domain';
import type { Clock, IdGenerator } from '../../../shared/kernel/clock.js';
import {
  canRemoveSuggestion,
  parseSuggestedUrl,
  suggestionLimitRefusal,
  type StoreSuggestion,
  type SuggestedUrlRefusal,
  type SuggestionLimitRefusal,
} from '../domain/store-suggestion.js';
import type { ListAccess, Wishlist } from '../domain/wishlist.js';
import type { ListAccessResolver } from './list-access.js';
import {
  DuplicateSuggestionError,
  type ReportReason,
  type ReportRepository,
  type StoreSuggestionRepository,
  type WishlistItemRepository,
} from './ports/repositories.js';

export type StoreSuggestionError =
  | { readonly kind: 'not_found' }
  | { readonly kind: 'friends_only' }
  | { readonly kind: 'cannot_report_own' }
  | { readonly kind: SuggestedUrlRefusal }
  | { readonly kind: SuggestionLimitRefusal };

const notFound = { kind: 'not_found' } as const;

export interface StoreSuggestionView extends StoreSuggestion {
  suggestedByName: string;
  mine: boolean;
  canRemove: boolean;
}

/**
 * "Outras lojas" (ADR-0038). Only the owner and confirmed friends see or send suggestions: a share
 * link alone is not enough, as with Pix details (ADR-0035), because whoever holds a forwarded link
 * is not someone the owner knows.
 */
export class StoreSuggestions {
  constructor(
    private readonly access: ListAccessResolver,
    private readonly items: WishlistItemRepository,
    private readonly suggestions: StoreSuggestionRepository,
    private readonly reports: ReportRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  /** The list, when the viewer is its owner or a confirmed friend of the owner. */
  private async gate(
    access: ListAccess,
    viewerId: string,
  ): Promise<Result<Wishlist, StoreSuggestionError>> {
    const wishlist = await this.access.resolve(access);
    if (!wishlist) return err(notFound);
    if (wishlist.isOwnedBy(viewerId)) return ok(wishlist);
    if (!(await this.access.areFriends(viewerId, wishlist.ownerId))) {
      return err({ kind: 'friends_only' });
    }
    return ok(wishlist);
  }

  async list(
    access: ListAccess,
    viewerId: string,
  ): Promise<Result<StoreSuggestionView[], StoreSuggestionError>> {
    const gate = await this.gate(access, viewerId);
    if (!gate.ok) return gate;
    const wishlist = gate.value;
    const rows = await this.suggestions.listByWishlist(wishlist.id);
    return ok(
      rows.map((s) => ({
        ...s,
        mine: s.suggestedBy === viewerId,
        canRemove: canRemoveSuggestion(s, viewerId, wishlist.ownerId),
      })),
    );
  }

  async suggest(
    access: ListAccess,
    viewerId: string,
    itemId: string,
    input: { url: string; priceCents: number | null },
  ): Promise<Result<StoreSuggestion, StoreSuggestionError>> {
    const gate = await this.gate(access, viewerId);
    if (!gate.ok) return gate;
    const item = await this.items.findById(itemId);
    if (item?.wishlistId !== gate.value.id) return err(notFound);
    const parsed = parseSuggestedUrl(input.url);
    if (!parsed.ok) return err({ kind: parsed.reason });
    const refusal = suggestionLimitRefusal(
      await this.suggestions.listByItem(itemId),
      viewerId,
      parsed.url,
    );
    if (refusal) return err({ kind: refusal });
    const suggestion: StoreSuggestion = {
      id: this.ids.next(),
      itemId,
      wishlistId: gate.value.id,
      suggestedBy: viewerId,
      url: parsed.url,
      host: parsed.host,
      priceCents: input.priceCents,
      createdAt: this.clock.now(),
    };
    try {
      await this.suggestions.add(suggestion);
    } catch (e) {
      if (e instanceof DuplicateSuggestionError) return err({ kind: 'duplicate_suggestion' });
      throw e;
    }
    return ok(suggestion);
  }

  /** The author takes it back, or the owner removes it (they judge what is valid). */
  async remove(
    access: ListAccess,
    viewerId: string,
    suggestionId: string,
  ): Promise<Result<void, StoreSuggestionError>> {
    const found = await this.find(access, viewerId, suggestionId);
    if (!found.ok) return found;
    const { wishlist, suggestion } = found.value;
    if (!canRemoveSuggestion(suggestion, viewerId, wishlist.ownerId)) return err(notFound);
    await this.suggestions.delete(suggestionId);
    return ok(undefined);
  }

  /** Same report flow as lists (prompt §7), pointing at the one link. */
  async report(
    access: ListAccess,
    viewerId: string,
    suggestionId: string,
    reason: ReportReason,
    details: string | null,
  ): Promise<Result<void, StoreSuggestionError>> {
    const found = await this.find(access, viewerId, suggestionId);
    if (!found.ok) return found;
    if (found.value.suggestion.suggestedBy === viewerId) return err({ kind: 'cannot_report_own' });
    await this.reports.add({
      id: this.ids.next(),
      wishlistId: found.value.wishlist.id,
      storeSuggestionId: suggestionId,
      reporterId: viewerId,
      reason,
      details: details?.trim() || null,
      createdAt: this.clock.now(),
    });
    return ok(undefined);
  }

  /** Maintainer removal after a report; its reports go with it. */
  async removeByModerator(suggestionId: string): Promise<Result<void, StoreSuggestionError>> {
    if (!(await this.suggestions.findById(suggestionId))) return err(notFound);
    await this.suggestions.delete(suggestionId);
    return ok(undefined);
  }

  private async find(
    access: ListAccess,
    viewerId: string,
    suggestionId: string,
  ): Promise<Result<{ wishlist: Wishlist; suggestion: StoreSuggestion }, StoreSuggestionError>> {
    const gate = await this.gate(access, viewerId);
    if (!gate.ok) return gate;
    const suggestion = await this.suggestions.findById(suggestionId);
    if (suggestion?.wishlistId !== gate.value.id) return err(notFound);
    return ok({ wishlist: gate.value, suggestion });
  }
}
