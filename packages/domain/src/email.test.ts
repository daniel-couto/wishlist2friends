import { describe, expect, it } from 'vitest';
import { parseEmail } from './email.js';

describe('parseEmail', () => {
  it('lower-cases and trims', () => {
    const r = parseEmail('  Ana@Example.COM ');
    expect(r.ok && r.value).toBe('ana@example.com');
  });
  it.each(['ana', 'ana@', '@x.com', 'a b@x.com', 'ana@localhost'])('rejects %s', (v) => {
    expect(parseEmail(v).ok).toBe(false);
  });
});
