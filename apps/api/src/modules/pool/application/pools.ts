import { err, ok, staticPixBrCode, type Result } from '@w2f/domain';
import type { Clock, IdGenerator } from '../../../shared/kernel/clock.js';
import { isRecentlyChanged, type PaymentDetails } from '../domain/payment-details.js';
import {
  canDeclare,
  canWithdraw,
  decide,
  poolTotals,
  type Contribution,
  type Pool,
  type PoolRefusal,
  type PoolStatus,
} from '../domain/pool.js';
import {
  PoolExistsError,
  type ListAccess,
  type ListGate,
  type PaymentDetailsRepository,
  type People,
  type PoolRepository,
} from './ports.js';
import type { SafetyBriefings } from './safety-briefings.js';

export type PoolError =
  | { readonly kind: 'not_found' }
  | { readonly kind: 'pool_exists' }
  | { readonly kind: 'payment_details_missing' }
  | { readonly kind: 'friends_only' }
  | { readonly kind: 'safety_briefing_required' }
  | { readonly kind: PoolRefusal };

const notFound = { kind: 'not_found' } as const;

export interface ContributionView extends Contribution {
  contributorName: string | null;
  mine: boolean;
}

export interface OwnerPoolView {
  pool: Pool;
  declaredCents: number;
  confirmedCents: number;
  contributions: ContributionView[];
}

/** Why a viewer does not get the Pix details (ADR-0035). */
export type PaymentLock = 'sign_in' | 'friends_only' | 'safety_briefing';

export interface FriendPoolView {
  pool: Pool;
  ownerName: string;
  declaredCents: number;
  confirmedCents: number;
  payment: {
    details: PaymentDetails;
    brCode: string | null;
    recentlyChanged: boolean;
  } | null;
  paymentLock: PaymentLock | null;
  myContributions: ContributionView[];
}

/** Pools ("vaquinhas"): friends pay the owner outside the app and declare it here (prompt §7). */
export class Pools {
  constructor(
    private readonly pools: PoolRepository,
    private readonly payments: PaymentDetailsRepository,
    private readonly lists: ListGate,
    private readonly people: People,
    private readonly briefings: SafetyBriefings,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async create(
    ownerId: string,
    wishlistId: string,
    itemId: string,
    targetCents: number,
  ): Promise<Result<OwnerPoolView, PoolError>> {
    if (!(await this.lists.ownsItem(ownerId, wishlistId, itemId))) return err(notFound);
    if (!(await this.payments.find(ownerId))) return err({ kind: 'payment_details_missing' });
    if (await this.briefings.isDue(ownerId, 'owner')) {
      return err({ kind: 'safety_briefing_required' });
    }
    const now = this.clock.now();
    const pool: Pool = {
      id: this.ids.next(),
      itemId,
      wishlistId,
      ownerId,
      targetCents,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.pools.insert(pool);
    } catch (e) {
      if (e instanceof PoolExistsError) return err({ kind: 'pool_exists' });
      throw e;
    }
    return ok({ pool, declaredCents: 0, confirmedCents: 0, contributions: [] });
  }

  async listForOwner(
    ownerId: string,
    wishlistId: string,
  ): Promise<Result<OwnerPoolView[], PoolError>> {
    if (!(await this.lists.ownsList(ownerId, wishlistId))) return err(notFound);
    const pools = await this.pools.listByWishlist(wishlistId);
    return ok(await this.ownerViews(ownerId, pools));
  }

  async update(
    ownerId: string,
    poolId: string,
    changes: { status?: PoolStatus | undefined; targetCents?: number | undefined },
  ): Promise<Result<OwnerPoolView, PoolError>> {
    const pool = await this.pools.findById(poolId);
    if (pool?.ownerId !== ownerId) return err(notFound);
    const next: Pool = {
      ...pool,
      status: changes.status ?? pool.status,
      targetCents: changes.targetCents ?? pool.targetCents,
      updatedAt: this.clock.now(),
    };
    await this.pools.update(next);
    return ok(await this.ownerView(ownerId, next));
  }

  async decide(
    ownerId: string,
    poolId: string,
    contributionId: string,
    status: 'confirmed' | 'rejected',
  ): Promise<Result<OwnerPoolView, PoolError>> {
    const pool = await this.pools.findById(poolId);
    const contribution = await this.pools.findContribution(contributionId);
    if (pool?.ownerId !== ownerId || contribution?.poolId !== poolId) return err(notFound);
    await this.pools.saveContribution(decide(contribution, status, this.clock.now()));
    return ok(await this.ownerView(ownerId, pool));
  }

  async viewForList(
    access: ListAccess,
    viewerId: string | null,
  ): Promise<Result<FriendPoolView[], PoolError>> {
    const list = await this.lists.viewable(access);
    if (!list) return err(notFound);
    const pools = await this.pools.listByWishlist(list.wishlistId);
    if (pools.length === 0) return ok([]);
    const contributions = await this.pools.contributions(pools.map((p) => p.id));
    const paymentLock = await this.paymentLock(access, viewerId, list.ownerId);
    // A locked viewer never gets the key, so do not even read it.
    const details = paymentLock ? null : await this.payments.find(list.ownerId);
    const ownerName = (await this.people.names([list.ownerId])).get(list.ownerId) ?? '';
    const viewerNames = viewerId ? await this.people.names([viewerId]) : new Map<string, string>();
    const now = this.clock.now();
    return ok(
      pools.map((pool) => {
        const mine = contributions.filter((c) => c.poolId === pool.id);
        const brCode = details
          ? staticPixBrCode({
              key: details.key,
              beneficiaryName: details.beneficiaryName,
              city: details.city,
            })
          : null;
        return {
          pool,
          ownerName,
          ...poolTotals(mine),
          payment: details
            ? {
                details,
                brCode: brCode?.ok ? brCode.value : null,
                recentlyChanged: isRecentlyChanged(details.keyChangedAt, now),
              }
            : null,
          paymentLock,
          // Friends only ever see their own declarations; the list of who gave is the owner's.
          myContributions: mine
            .filter((c) => viewerId !== null && c.contributorId === viewerId)
            .map((c) => ({
              ...c,
              contributorName: viewerNames.get(viewerId ?? '') ?? null,
              mine: true,
            })),
        };
      }),
    );
  }

  async declare(
    access: ListAccess,
    poolId: string,
    contributorId: string,
    input: { amountCents: number; message: string | null; anonymous: boolean },
  ): Promise<Result<ContributionView, PoolError>> {
    const list = await this.lists.viewable(access);
    const pool = await this.pools.findById(poolId);
    if (!list || pool?.wishlistId !== list.wishlistId) return err(notFound);
    const refusal = canDeclare(pool, contributorId);
    if (refusal) return err({ kind: refusal });
    const lock = await this.paymentLock(access, contributorId, list.ownerId);
    if (lock === 'friends_only') return err({ kind: 'friends_only' });
    if (lock === 'safety_briefing') return err({ kind: 'safety_briefing_required' });
    const contribution: Contribution = {
      id: this.ids.next(),
      poolId,
      contributorId,
      amountCents: input.amountCents,
      message: input.message?.trim() || null,
      anonymous: input.anonymous,
      status: 'declared',
      declaredAt: this.clock.now(),
      decidedAt: null,
    };
    await this.pools.saveContribution(contribution);
    const name = (await this.people.names([contributorId])).get(contributorId) ?? null;
    return ok({ ...contribution, contributorName: name, mine: true });
  }

  async withdraw(
    contributorId: string,
    poolId: string,
    contributionId: string,
  ): Promise<Result<void, PoolError>> {
    const c = await this.pools.findContribution(contributionId);
    if (c?.poolId !== poolId || c.contributorId !== contributorId) return err(notFound);
    const refusal = canWithdraw(c);
    if (refusal) return err({ kind: refusal });
    await this.pools.deleteContribution(contributionId);
    return ok(undefined);
  }

  /**
   * Pix details go only to confirmed friends of the owner who finished the contributor briefing.
   * A share link alone shows the gift and the progress, never the key (ADR-0035). The friend
   * route already proved the friendship (ListAccessResolver); the link route did not.
   */
  private async paymentLock(
    access: ListAccess,
    viewerId: string | null,
    ownerId: string,
  ): Promise<PaymentLock | null> {
    if (viewerId === ownerId) return null;
    if (viewerId === null) return 'sign_in';
    if (access.kind === 'link' && !(await this.lists.areFriends(viewerId, ownerId))) {
      return 'friends_only';
    }
    return (await this.briefings.isDue(viewerId, 'contributor')) ? 'safety_briefing' : null;
  }

  private async ownerView(ownerId: string, pool: Pool): Promise<OwnerPoolView> {
    const [view] = await this.ownerViews(ownerId, [pool]);
    if (!view) throw new Error('unreachable: one pool in, one view out');
    return view;
  }

  private async ownerViews(ownerId: string, pools: Pool[]): Promise<OwnerPoolView[]> {
    const contributions = await this.pools.contributions(pools.map((p) => p.id));
    const names = await this.people.names(
      contributions.flatMap((c) => (c.contributorId && !c.anonymous ? [c.contributorId] : [])),
    );
    return pools.map((pool) => {
      const own = contributions.filter((c) => c.poolId === pool.id);
      return {
        pool,
        ...poolTotals(own),
        contributions: own.map((c) => ({
          ...c,
          // Anonymous means anonymous to the owner too; the bank receipt may still show the payer.
          contributorName:
            c.anonymous || !c.contributorId ? null : (names.get(c.contributorId) ?? null),
          mine: c.contributorId === ownerId,
        })),
      };
    });
  }
}
