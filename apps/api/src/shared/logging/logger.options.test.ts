import { Writable } from 'node:stream';
import { pinoHttp, type Options } from 'pino-http';
import { describe, expect, it } from 'vitest';
import { testEnv } from '../../../test/support/test-env.js';
import { loggerOptions } from './logger.options.js';

describe('loggerOptions', () => {
  it('keeps secrets and personal data out of request logs: cookies, tokens, IP, user agent', async () => {
    const lines: string[] = [];
    const sink = new Writable({
      write(chunk: Buffer, _enc, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const options = { ...(loggerOptions(testEnv()).pinoHttp as Options), transport: undefined };
    const logger = pinoHttp({ ...options, level: 'info' }, sink);

    const { IncomingMessage, ServerResponse } = await import('node:http');
    const { Socket } = await import('node:net');
    const req = new IncomingMessage(new Socket());
    req.method = 'GET';
    req.url = '/api/auth/verify-email?token=secret-token&callbackURL=/listas';
    req.headers = {
      cookie: 'session=secret-cookie',
      'user-agent': 'SecretBrowser/1.0',
      'cf-connecting-ip': '203.0.113.7',
      'x-forwarded-for': '203.0.113.7',
      referer: 'https://example.test/l/secret-share-token',
    };
    Object.assign(req, { id: 'req-1' });
    const res = new ServerResponse(req);
    res.setHeader('set-cookie', 'session=secret-session');

    logger(req, res);
    res.statusCode = 302;
    // No real socket behind this response: signal completion the way Node does.
    res.emit('finish');
    await new Promise((resolve) => setImmediate(resolve));

    const log = lines.join('');
    expect(log).toContain('/api/auth/verify-email?token=[redacted]&callbackURL=/listas');
    expect(log).not.toContain('secret-token');
    expect(log).not.toContain('secret-cookie');
    expect(log).not.toContain('secret-session');
    // Data minimization (ADR-0034): no IP, user agent or referer in request logs.
    expect(log).not.toContain('203.0.113.7');
    expect(log).not.toContain('SecretBrowser');
    expect(log).not.toContain('secret-share-token');
    expect(log).not.toContain('remoteAddress');
  });
});
