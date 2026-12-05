/**
 * Politeness: at most one request per domain every `minIntervalMs` from this process.
 * Callers wait their turn up to `maxWaitMs`; beyond that the call is refused.
 * Single-process scope is enough for Phase 1 (one api container); the Phase 2 price job
 * adds per-domain throttling in the queue itself.
 */
export class DomainRateLimiter {
  private readonly nextSlot = new Map<string, number>();

  constructor(
    private readonly minIntervalMs: number,
    private readonly maxWaitMs: number,
    private readonly now: () => number = Date.now,
    private readonly sleep: (ms: number) => Promise<void> = (ms) =>
      new Promise((r) => setTimeout(r, ms)),
  ) {}

  /** Returns false when the wait would exceed maxWaitMs. */
  async acquire(domain: string): Promise<boolean> {
    const now = this.now();
    const slot = Math.max(now, this.nextSlot.get(domain) ?? 0);
    const wait = slot - now;
    if (wait > this.maxWaitMs) return false;
    this.nextSlot.set(domain, slot + this.minIntervalMs);
    if (this.nextSlot.size > 10_000) this.prune(now);
    if (wait > 0) await this.sleep(wait);
    return true;
  }

  private prune(now: number): void {
    for (const [d, t] of this.nextSlot) if (t < now) this.nextSlot.delete(d);
  }
}
