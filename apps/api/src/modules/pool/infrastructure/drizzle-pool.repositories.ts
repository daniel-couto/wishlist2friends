import { createHash } from 'node:crypto';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import type { SafetyBriefingRole } from '@w2f/domain';
import type { Database } from '../../../shared/db/database.js';
import { isUniqueViolation } from '../../../shared/db/pg-errors.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import type { PaymentDetails } from '../domain/payment-details.js';
import type { Contribution, Pool } from '../domain/pool.js';
import {
  PoolExistsError,
  type KeyFingerprinter,
  type PaymentDetailsChange,
  type PaymentDetailsRepository,
  type People,
  type PoolRepository,
  type SafetyBriefingRepository,
} from '../application/ports.js';
import {
  paymentDetailChanges,
  paymentDetails,
  poolContributions,
  pools,
  safetyBriefingAcceptances,
} from './pool.schema.js';

export const sha256Fingerprinter: KeyFingerprinter = {
  fingerprint: (value) => createHash('sha256').update(value).digest('hex'),
};

type DetailsRow = typeof paymentDetails.$inferSelect;
const toDetails = (r: DetailsRow): PaymentDetails => ({
  userId: r.userId,
  key: { type: r.keyType, value: r.key },
  beneficiaryName: r.beneficiaryName,
  city: r.city,
  updatedAt: r.updatedAt,
  keyChangedAt: r.keyChangedAt,
});

export class DrizzlePaymentDetailsRepository implements PaymentDetailsRepository {
  constructor(private readonly db: Database) {}

  async find(userId: string): Promise<PaymentDetails | null> {
    const [row] = await this.db
      .select()
      .from(paymentDetails)
      .where(eq(paymentDetails.userId, userId))
      .limit(1);
    return row ? toDetails(row) : null;
  }

  async findMany(userIds: readonly string[]): Promise<Map<string, PaymentDetails>> {
    if (userIds.length === 0) return new Map();
    const rows = await this.db
      .select()
      .from(paymentDetails)
      .where(inArray(paymentDetails.userId, [...userIds]));
    return new Map(rows.map((r) => [r.userId, toDetails(r)]));
  }

  async lastKeyFingerprint(userId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ f: paymentDetailChanges.keyFingerprint })
      .from(paymentDetailChanges)
      .where(eq(paymentDetailChanges.userId, userId))
      .orderBy(desc(paymentDetailChanges.changedAt))
      .limit(1);
    return row?.f ?? null;
  }

  async save(
    userId: string,
    details: PaymentDetails | null,
    change: PaymentDetailsChange & { keyFingerprint: string },
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      if (details) {
        const values = {
          userId,
          keyType: details.key.type,
          key: details.key.value,
          beneficiaryName: details.beneficiaryName,
          city: details.city,
          updatedAt: details.updatedAt,
          keyChangedAt: details.keyChangedAt,
        };
        await tx
          .insert(paymentDetails)
          .values(values)
          .onConflictDoUpdate({ target: paymentDetails.userId, set: values });
      } else {
        await tx.delete(paymentDetails).where(eq(paymentDetails.userId, userId));
      }
      await tx.insert(paymentDetailChanges).values({ userId, ...change });
    });
  }

  async history(userId: string, limit: number): Promise<PaymentDetailsChange[]> {
    return this.db
      .select({
        changedAt: paymentDetailChanges.changedAt,
        action: paymentDetailChanges.action,
        keyType: paymentDetailChanges.keyType,
        maskedKey: paymentDetailChanges.maskedKey,
      })
      .from(paymentDetailChanges)
      .where(eq(paymentDetailChanges.userId, userId))
      .orderBy(desc(paymentDetailChanges.changedAt))
      .limit(limit);
  }
}

export class DrizzlePoolRepository implements PoolRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Pool | null> {
    const [row] = await this.db.select().from(pools).where(eq(pools.id, id)).limit(1);
    return row ?? null;
  }

  async findByItem(itemId: string): Promise<Pool | null> {
    const [row] = await this.db.select().from(pools).where(eq(pools.itemId, itemId)).limit(1);
    return row ?? null;
  }

  listByWishlist(wishlistId: string): Promise<Pool[]> {
    return this.db
      .select()
      .from(pools)
      .where(eq(pools.wishlistId, wishlistId))
      .orderBy(asc(pools.createdAt));
  }

  async insert(pool: Pool): Promise<void> {
    try {
      await this.db.insert(pools).values(pool);
    } catch (e) {
      if (isUniqueViolation(e)) throw new PoolExistsError();
      throw e;
    }
  }

  async update(pool: Pool): Promise<void> {
    await this.db
      .update(pools)
      .set({ status: pool.status, targetCents: pool.targetCents, updatedAt: pool.updatedAt })
      .where(eq(pools.id, pool.id));
  }

  async contributions(poolIds: readonly string[]): Promise<Contribution[]> {
    if (poolIds.length === 0) return [];
    return this.db
      .select()
      .from(poolContributions)
      .where(inArray(poolContributions.poolId, [...poolIds]))
      .orderBy(asc(poolContributions.declaredAt));
  }

  async findContribution(id: string): Promise<Contribution | null> {
    const [row] = await this.db
      .select()
      .from(poolContributions)
      .where(eq(poolContributions.id, id))
      .limit(1);
    return row ?? null;
  }

  async saveContribution(c: Contribution): Promise<void> {
    await this.db
      .insert(poolContributions)
      .values(c)
      .onConflictDoUpdate({
        target: poolContributions.id,
        set: { status: c.status, decidedAt: c.decidedAt },
      });
  }

  async deleteContribution(id: string): Promise<void> {
    await this.db.delete(poolContributions).where(eq(poolContributions.id, id));
  }
}

export class DrizzlePeople implements People {
  constructor(private readonly db: Database) {}

  async names(userIds: readonly string[]): Promise<Map<string, string>> {
    if (userIds.length === 0) return new Map();
    const rows = await this.db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(inArray(users.id, [...new Set(userIds)]));
    return new Map(rows.map((r) => [r.id, r.name]));
  }

  async contact(userId: string): Promise<{ name: string; email: string } | null> {
    const [row] = await this.db
      .select({ name: users.name, email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return row ?? null;
  }
}

export class DrizzleSafetyBriefingRepository implements SafetyBriefingRepository {
  constructor(private readonly db: Database) {}

  async acceptedAt(
    userId: string,
    role: SafetyBriefingRole,
    version: string,
  ): Promise<Date | null> {
    const [row] = await this.db
      .select({ acceptedAt: safetyBriefingAcceptances.acceptedAt })
      .from(safetyBriefingAcceptances)
      .where(
        and(
          eq(safetyBriefingAcceptances.userId, userId),
          eq(safetyBriefingAcceptances.role, role),
          eq(safetyBriefingAcceptances.version, version),
        ),
      )
      .limit(1);
    return row?.acceptedAt ?? null;
  }

  async accept(userId: string, role: SafetyBriefingRole, version: string, at: Date): Promise<Date> {
    await this.db
      .insert(safetyBriefingAcceptances)
      .values({ userId, role, version, acceptedAt: at })
      .onConflictDoNothing();
    return (await this.acceptedAt(userId, role, version)) ?? at;
  }
}
