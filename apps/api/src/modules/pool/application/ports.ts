import type { PixKeyType, SafetyBriefingRole } from '@w2f/domain';
import type { PaymentDetails } from '../domain/payment-details.js';
import type { Contribution, Pool } from '../domain/pool.js';

export interface PaymentDetailsChange {
  changedAt: Date;
  action: 'set' | 'removed';
  keyType: PixKeyType;
  maskedKey: string;
}

export interface PaymentDetailsRepository {
  find(userId: string): Promise<PaymentDetails | null>;
  findMany(userIds: readonly string[]): Promise<Map<string, PaymentDetails>>;
  /** Fingerprint of the most recently set key, even if it was removed since. */
  lastKeyFingerprint(userId: string): Promise<string | null>;
  /** Saves (or deletes, with null) the details and appends the history entry in one transaction. */
  save(
    userId: string,
    details: PaymentDetails | null,
    change: PaymentDetailsChange & { keyFingerprint: string },
  ): Promise<void>;
  history(userId: string, limit: number): Promise<PaymentDetailsChange[]>;
}

export interface SafetyBriefingRepository {
  acceptedAt(userId: string, role: SafetyBriefingRole, version: string): Promise<Date | null>;
  /** Records the acceptance once; a repeat keeps the first date and returns it. */
  accept(userId: string, role: SafetyBriefingRole, version: string, at: Date): Promise<Date>;
}

export interface PoolRepository {
  findById(id: string): Promise<Pool | null>;
  findByItem(itemId: string): Promise<Pool | null>;
  listByWishlist(wishlistId: string): Promise<Pool[]>;
  /** Throws PoolExistsError when the item already has a pool. */
  insert(pool: Pool): Promise<void>;
  update(pool: Pool): Promise<void>;
  contributions(poolIds: readonly string[]): Promise<Contribution[]>;
  findContribution(id: string): Promise<Contribution | null>;
  saveContribution(contribution: Contribution): Promise<void>;
  deleteContribution(id: string): Promise<void>;
}

export class PoolExistsError extends Error {
  constructor() {
    super('pool already exists for this item');
  }
}

/** How the pool module checks list access (implemented over the wishlist module). */
export type ListAccess =
  | { readonly kind: 'link'; readonly token: string }
  | { readonly kind: 'friend'; readonly wishlistId: string; readonly viewerId: string };

export interface ListGate {
  viewable(access: ListAccess): Promise<{ wishlistId: string; ownerId: string } | null>;
  ownsList(ownerId: string, wishlistId: string): Promise<boolean>;
  ownsItem(ownerId: string, wishlistId: string, itemId: string): Promise<boolean>;
  areFriends(a: string, b: string): Promise<boolean>;
}

export interface People {
  names(userIds: readonly string[]): Promise<Map<string, string>>;
  contact(userId: string): Promise<{ name: string; email: string } | null>;
}

/** One-way hash of a key, to compare keys in the history without storing them there. */
export interface KeyFingerprinter {
  fingerprint(value: string): string;
}

export const PAYMENT_DETAILS_REPOSITORY = Symbol('PaymentDetailsRepository');
export const SAFETY_BRIEFING_REPOSITORY = Symbol('SafetyBriefingRepository');
export const POOL_REPOSITORY = Symbol('PoolRepository');
export const LIST_GATE = Symbol('ListGate');
export const PEOPLE = Symbol('People');
