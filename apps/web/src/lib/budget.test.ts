import { describe, expect, it } from 'vitest';
import { DEFAULT_BUDGET, parseBudget } from './budget';

describe('parseBudget', () => {
  it('reads whole reais', () => {
    expect(parseBudget('80')).toBe(80);
    expect(parseBudget('100000')).toBe(100_000);
  });
  it.each([undefined, '', '0', '-5', '12,50', 'abc', '100001', ['1', '2']])(
    'falls back to the default for %j',
    (value) => expect(parseBudget(value)).toBe(DEFAULT_BUDGET),
  );
});
