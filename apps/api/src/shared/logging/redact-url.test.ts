import { describe, expect, it } from 'vitest';
import { redactUrl } from './redact-url.js';

describe('redactUrl', () => {
  it('hides capability tokens in paths, keeping the rest of the route', () => {
    expect(redactUrl('/v1/shared/abc123/items/9/reservation')).toBe(
      '/v1/shared/[redacted]/items/9/reservation',
    );
    expect(redactUrl('/v1/shared/abc123')).toBe('/v1/shared/[redacted]');
    expect(redactUrl('/v1/friends/invites/tok/accept')).toBe(
      '/v1/friends/invites/[redacted]/accept',
    );
    expect(redactUrl('/v1/friends/request-links/tok/requests')).toBe(
      '/v1/friends/request-links/[redacted]/requests',
    );
    expect(redactUrl('/api/auth/reset-password/tok?callbackURL=%2Fx')).toBe(
      '/api/auth/reset-password/[redacted]?callbackURL=%2Fx',
    );
  });

  it('hides one-time tokens and OAuth codes in the query string', () => {
    expect(redactUrl('/api/auth/verify-email?token=abc&callbackURL=/listas')).toBe(
      '/api/auth/verify-email?token=[redacted]&callbackURL=/listas',
    );
    expect(redactUrl('/api/auth/callback/google?state=s&code=c')).toBe(
      '/api/auth/callback/google?state=[redacted]&code=[redacted]',
    );
    expect(redactUrl('/v1/images?u=x&Sig=abc')).toBe('/v1/images?u=x&Sig=[redacted]');
  });

  it('leaves ordinary URLs alone', () => {
    expect(redactUrl('/v1/wishlists/42/items?page=2')).toBe('/v1/wishlists/42/items?page=2');
    expect(redactUrl('/health')).toBe('/health');
    expect(redactUrl('/v1/x?flag')).toBe('/v1/x?flag');
  });
});
