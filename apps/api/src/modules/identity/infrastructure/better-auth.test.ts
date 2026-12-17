import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Mailer } from '../../../shared/mail/mailer.js';
import { sendInBackground } from './better-auth.js';

describe('sendInBackground', () => {
  afterEach(() => vi.restoreAllMocks());

  it('logs a failed send without the address instead of leaving an unhandled rejection', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const mailer: Mailer = { send: () => Promise.reject(new Error('550 suppressed')) };

    sendInBackground(
      mailer,
      { to: 'a@b.test', subject: 's', preview: 'p', greeting: 'g', intro: [], reason: 'r' },
      'reset-password',
    );
    await new Promise((resolve) => setImmediate(resolve));

    expect(logged).toHaveBeenCalledWith(
      { kind: 'reset-password', error: '550 suppressed' },
      'auth e-mail failed',
    );
    expect(JSON.stringify(logged.mock.calls)).not.toContain('a@b.test');
  });
});
