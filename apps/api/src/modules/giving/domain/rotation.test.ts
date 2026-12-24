import { describe, expect, it } from 'vitest';
import { brazilianDay } from './rotation.js';

describe('brazilianDay', () => {
  it('turns at midnight in Brazil, not in UTC', () => {
    expect(brazilianDay(new Date('2026-12-24T02:59:00Z'))).toBe('2026-12-23');
    expect(brazilianDay(new Date('2026-12-24T03:00:00Z'))).toBe('2026-12-24');
  });
});
