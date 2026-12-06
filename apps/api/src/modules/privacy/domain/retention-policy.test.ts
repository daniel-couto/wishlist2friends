import { describe, expect, it } from 'vitest';
import { RETENTION, retentionCutoffs } from './retention-policy.js';

describe('retentionCutoffs', () => {
  it('derives every cutoff from now', () => {
    const now = new Date('2026-12-06T03:17:00Z');
    const c = retentionCutoffs(now);
    expect(c.expiredBefore).toEqual(now);
    expect(now.getTime() - c.resolvedReportsBefore.getTime()).toBe(RETENTION.resolvedReportsMs);
    expect(c.pixHistoryBefore.toISOString()).toBe('2025-12-06T03:17:00.000Z');
  });
});
