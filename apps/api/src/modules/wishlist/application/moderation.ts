import { err, ok, type Result } from '@w2f/domain';
import type { Clock, IdGenerator } from '../../../shared/kernel/clock.js';
import type { ListAccess } from '../domain/wishlist.js';
import { notFound, type WishlistError } from './errors.js';
import type { ListAccessResolver } from './list-access.js';
import type {
  OpenReport,
  ReportReason,
  ReportRepository,
  WishlistRepository,
} from './ports/repositories.js';

/** Reports of abusive lists or pools, and suspension by the maintainer (prompt §7). */
export class Moderation {
  constructor(
    private readonly access: ListAccessResolver,
    private readonly lists: WishlistRepository,
    private readonly reports: ReportRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async report(
    access: ListAccess,
    reporterId: string,
    reason: ReportReason,
    details: string | null,
  ): Promise<Result<void, WishlistError>> {
    const wishlist = await this.access.resolve(access);
    if (!wishlist || wishlist.isOwnedBy(reporterId)) return err(notFound);
    await this.reports.add({
      id: this.ids.next(),
      wishlistId: wishlist.id,
      reporterId,
      reason,
      details: details?.trim() || null,
      createdAt: this.clock.now(),
    });
    return ok(undefined);
  }

  listOpen(): Promise<OpenReport[]> {
    return this.reports.listOpen(200);
  }

  /** Closes one report without acting on it (e.g. a link that turned out fine). */
  async resolveReport(reportId: string): Promise<Result<void, WishlistError>> {
    return (await this.reports.resolve(reportId, this.clock.now())) ? ok(undefined) : err(notFound);
  }

  async suspend(wishlistId: string, reason: string): Promise<Result<void, WishlistError>> {
    const wishlist = await this.lists.findById(wishlistId);
    if (!wishlist) return err(notFound);
    const now = this.clock.now();
    wishlist.suspend(reason, now);
    await this.lists.save(wishlist);
    await this.reports.resolveForWishlist(wishlistId, now);
    return ok(undefined);
  }

  async unsuspend(wishlistId: string): Promise<Result<void, WishlistError>> {
    const wishlist = await this.lists.findById(wishlistId);
    if (!wishlist) return err(notFound);
    wishlist.unsuspend(this.clock.now());
    await this.lists.save(wishlist);
    return ok(undefined);
  }
}
