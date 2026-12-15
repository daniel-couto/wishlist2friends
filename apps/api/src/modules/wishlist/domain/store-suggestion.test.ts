import { describe, expect, it } from 'vitest';
import {
  MAX_SUGGESTIONS_PER_ITEM,
  MAX_SUGGESTIONS_PER_PERSON_PER_ITEM,
  canRemoveSuggestion,
  parseSuggestedUrl,
  suggestionLimitRefusal,
} from './store-suggestion.js';

describe('parseSuggestedUrl', () => {
  it('accepts a shop link and shows its host without www', () => {
    expect(parseSuggestedUrl('  https://www.Loja.com.br/produto/123?cor=azul ')).toEqual({
      ok: true,
      url: 'https://www.loja.com.br/produto/123?cor=azul',
      host: 'loja.com.br',
    });
  });

  it.each([
    ['empty', ''],
    ['not a url', 'loja.com.br/produto'],
    ['javascript', 'javascript:alert(1)'],
    ['data', 'data:text/html,<b>oi</b>'],
    ['ftp', 'ftp://loja.com.br/x'],
    ['credentials hiding the real host', 'https://amazon.com.br@golpe.xyz/oferta'],
    ['ipv4', 'http://192.168.0.10/loja'],
    ['ipv6', 'http://[::1]/loja'],
    ['no dot', 'http://intranet/loja'],
    ['too long', `https://loja.com.br/${'a'.repeat(2048)}`],
  ])('refuses %s', (_label, raw) => {
    expect(parseSuggestedUrl(raw)).toEqual({ ok: false, reason: 'invalid_store_link' });
  });

  it('shows look-alike Unicode hosts as punycode', () => {
    const r = parseSuggestedUrl('https://аmazon.com.br/x'); // Cyrillic "а"
    expect(r.ok && r.host.startsWith('xn--')).toBe(true);
  });
});

describe('canRemoveSuggestion', () => {
  it('lets the author and the list owner remove, nobody else', () => {
    expect(canRemoveSuggestion({ suggestedBy: 'ana' }, 'ana', 'dono')).toBe(true);
    expect(canRemoveSuggestion({ suggestedBy: 'ana' }, 'dono', 'dono')).toBe(true);
    expect(canRemoveSuggestion({ suggestedBy: 'ana' }, 'bia', 'dono')).toBe(false);
  });
});

describe('suggestionLimitRefusal', () => {
  const s = (suggestedBy: string, n: number) => ({ suggestedBy, url: `https://l.com/${n}` });

  it('refuses the same link twice on an item', () => {
    expect(suggestionLimitRefusal([s('ana', 1)], 'bia', 'https://l.com/1')).toBe(
      'duplicate_suggestion',
    );
  });

  it('caps suggestions per person and per item', () => {
    const mine = Array.from({ length: MAX_SUGGESTIONS_PER_PERSON_PER_ITEM }, (_, i) => s('ana', i));
    expect(suggestionLimitRefusal(mine, 'ana', 'https://l.com/x')).toBe('too_many_suggestions');
    expect(suggestionLimitRefusal(mine, 'bia', 'https://l.com/x')).toBeNull();
    const full = Array.from({ length: MAX_SUGGESTIONS_PER_ITEM }, (_, i) => s(`p${i}`, i));
    expect(suggestionLimitRefusal(full, 'bia', 'https://l.com/x')).toBe('too_many_suggestions');
  });
});
