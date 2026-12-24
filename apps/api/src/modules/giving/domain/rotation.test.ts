import { describe, expect, it } from 'vitest';
import { brazilianDay, brazilianWeek } from './rotation.js';

describe('brazilianDay', () => {
  it('turns at midnight in Brazil, not in UTC', () => {
    expect(brazilianDay(new Date('2026-12-24T02:59:00Z'))).toBe('2026-12-23');
    expect(brazilianDay(new Date('2026-12-24T03:00:00Z'))).toBe('2026-12-24');
  });
});

describe('brazilianWeek', () => {
  it('goes from Monday to Sunday, in Brazil', () => {
    expect(brazilianWeek(new Date('2026-12-21T02:59:00Z'))).toBe('2026-12-14');
    expect(brazilianWeek(new Date('2026-12-21T03:00:00Z'))).toBe('2026-12-21');
    expect(brazilianWeek(new Date('2026-12-28T02:59:00Z'))).toBe('2026-12-21');
    expect(brazilianWeek(new Date('2027-01-01T12:00:00Z'))).toBe('2026-12-28');
  });
});
