import { describe, expect, it } from 'vitest';
import { safeNextPath } from './safe-redirect';

describe('safeNextPath', () => {
  it.each(['/listas', '/l/abc?x=1', '/conta'])('keeps same-site path %s', (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([
    '//evil.example',
    '/\\evil.example',
    'https://evil.example',
    'javascript:alert(1)',
    '',
    undefined,
  ])('replaces %s with the fallback', (value) => {
    expect(safeNextPath(value)).toBe('/listas');
  });

  it('uses the first value of a repeated parameter', () => {
    expect(safeNextPath(['/conta', '//evil'])).toBe('/conta');
  });
});
