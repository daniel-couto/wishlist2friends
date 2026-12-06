import type { RetentionCutoffs } from '../../domain/retention-policy.js';

/** Rows deleted per kind of data, for the job's log line. */
export type PurgeReport = Record<string, number>;

export interface RetentionStore {
  purge(cutoffs: RetentionCutoffs): Promise<PurgeReport>;
}

export const RETENTION_STORE = Symbol('RetentionStore');
