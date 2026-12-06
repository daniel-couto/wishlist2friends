import type { Clock } from '../../../shared/kernel/clock.js';
import { retentionCutoffs } from '../domain/retention-policy.js';
import type { PurgeReport, RetentionStore } from './ports/retention-store.js';

/** Deletes data past its retention limit. Idempotent: safe to run at any time, any number of times. */
export class PurgeExpiredData {
  constructor(
    private readonly store: RetentionStore,
    private readonly clock: Clock,
  ) {}

  execute(): Promise<PurgeReport> {
    return this.store.purge(retentionCutoffs(this.clock.now()));
  }
}
