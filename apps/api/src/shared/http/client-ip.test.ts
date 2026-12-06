import type { FastifyRequest } from 'fastify';
import { describe, expect, it } from 'vitest';
import { clientIp } from './client-ip.js';

const request = (headers: Record<string, string | string[]>, ip = '10.0.0.5') =>
  ({ headers, ip }) as unknown as FastifyRequest;

describe('clientIp', () => {
  it('trusts the configured edge header over the spoofable forwarded chain', () => {
    const req = request(
      { 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '1.2.3.4' },
      '1.2.3.4',
    );
    expect(clientIp(req, 'cf-connecting-ip')).toBe('203.0.113.7');
  });

  it('takes the first address of a list header', () => {
    expect(
      clientIp(request({ 'x-forwarded-for': '198.51.100.1, 10.0.0.2' }), 'x-forwarded-for'),
    ).toBe('198.51.100.1');
  });

  it('falls back to the socket-derived address when the header is missing', () => {
    expect(clientIp(request({}), 'cf-connecting-ip')).toBe('10.0.0.5');
  });
});
