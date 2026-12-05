export type PoolStatus = 'open' | 'closed';
export type ContributionStatus = 'declared' | 'confirmed' | 'rejected';

export interface Pool {
  id: string;
  itemId: string;
  wishlistId: string;
  ownerId: string;
  targetCents: number;
  status: PoolStatus;
  createdAt: Date;
  updatedAt: Date;
}

/** A friend's statement that they paid the owner directly; only the owner can confirm it. */
export interface Contribution {
  id: string;
  poolId: string;
  /** Null after the contributor deleted their account. */
  contributorId: string | null;
  amountCents: number;
  message: string | null;
  anonymous: boolean;
  status: ContributionStatus;
  declaredAt: Date;
  decidedAt: Date | null;
}

export type PoolRefusal = 'own_pool' | 'pool_closed' | 'already_confirmed';

/** Progress shows declared and confirmed separately (prompt §7). Rejected ones count for neither. */
export function poolTotals(contributions: readonly Contribution[]): {
  declaredCents: number;
  confirmedCents: number;
} {
  let declaredCents = 0;
  let confirmedCents = 0;
  for (const c of contributions) {
    if (c.status === 'rejected') continue;
    declaredCents += c.amountCents;
    if (c.status === 'confirmed') confirmedCents += c.amountCents;
  }
  return { declaredCents, confirmedCents };
}

export function canDeclare(pool: Pool, contributorId: string): PoolRefusal | null {
  if (pool.ownerId === contributorId) return 'own_pool';
  if (pool.status !== 'open') return 'pool_closed';
  return null;
}

/** The contributor may take back a declaration until the owner confirms it. */
export function canWithdraw(contribution: Contribution): PoolRefusal | null {
  return contribution.status === 'confirmed' ? 'already_confirmed' : null;
}

/** Owner decisions can be corrected: confirm or reject from any state. */
export function decide(
  contribution: Contribution,
  status: 'confirmed' | 'rejected',
  now: Date,
): Contribution {
  return { ...contribution, status, decidedAt: now };
}
