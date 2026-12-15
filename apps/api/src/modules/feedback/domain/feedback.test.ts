import { describe, expect, it } from 'vitest';
import { isClosed, normalizeAppVersion, normalizePage } from './feedback.js';

describe('normalizePage', () => {
  it.each([
    ['/listas/7f3c2a10-0000-4000-8000-000000000000?x=1', '/listas'],
    ['/l/AbCdEf123456-secret-token', '/l'],
    ['/', '/'],
    ['/conta#pix', '/conta'],
    ['conta', '/conta'],
    ['  /Amigos/  ', '/amigos'],
    ['', null],
    ['/%2e%2e', null],
    ['/<script>', null],
    [null, null],
    [undefined, null],
  ])('%s -> %s', (raw, expected) => {
    expect(normalizePage(raw)).toBe(expected);
  });
});

describe('normalizeAppVersion', () => {
  it('keeps plain version strings and drops the rest', () => {
    expect(normalizeAppVersion('1.4.0 (12)')).toBe('1.4.0 (12)');
    expect(normalizeAppVersion(' 0.1.0-beta ')).toBe('0.1.0-beta');
    expect(normalizeAppVersion('<img src=x>')).toBeNull();
    expect(normalizeAppVersion('')).toBeNull();
    expect(normalizeAppVersion(null)).toBeNull();
  });
});

describe('isClosed', () => {
  it('treats done and dismissed as closed', () => {
    expect(
      ['new', 'read', 'planned', 'done', 'dismissed'].map((s) => isClosed(s as never)),
    ).toEqual([false, false, false, true, true]);
  });
});
