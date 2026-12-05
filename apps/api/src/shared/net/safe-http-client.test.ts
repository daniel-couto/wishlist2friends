import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SafeFetchError, SafeHttpClient, type Resolver } from './safe-http-client.js';

// Fake DNS: "*.ok.test" -> the local test server; "*.evil.test" -> private ranges.
const DNS: Record<string, string[]> = {
  'shop.ok.test': ['127.0.0.1'],
  'evil.test': ['10.0.0.5'],
  'metadata.evil.test': ['169.254.169.254'],
  'mixed.evil.test': ['127.0.0.1', '192.168.1.1'],
};
const resolver: Resolver = (host) => {
  const ips = DNS[host];
  return ips
    ? Promise.resolve(ips.map((address) => ({ address, family: 4 })))
    : Promise.reject(new Error('ENOTFOUND'));
};

let server: Server;
let port: number;

beforeAll(async () => {
  server = createServer((req, res) => {
    const path = req.url ?? '/';
    if (path === '/product') {
      res
        .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
        .end('<html><title>ok</title></html>');
    } else if (path === '/redirect-ok') {
      res.writeHead(302, { location: `http://shop.ok.test:${port}/product` }).end();
    } else if (path === '/redirect-private') {
      res.writeHead(302, { location: 'http://evil.test/' }).end();
    } else if (path === '/redirect-metadata') {
      res.writeHead(301, { location: 'http://169.254.169.254/latest/meta-data/' }).end();
    } else if (path === '/loop') {
      res.writeHead(302, { location: '/loop' }).end();
    } else if (path === '/big') {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('x'.repeat(50_000));
    } else if (path === '/pdf') {
      res.writeHead(200, { 'content-type': 'application/pdf' }).end('%PDF');
    } else if (path === '/slow') {
      setTimeout(() => res.writeHead(200, { 'content-type': 'text/html' }).end('late'), 2_000);
    } else {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
});

// Only 127.0.0.1 is "public" in this test world; every real private range stays blocked.
const client = new SafeHttpClient({
  userAgent: 'TestBot/1.0',
  resolver,
  isAllowedAddress: (a) => a === '127.0.0.1',
  allowNonDefaultPorts: true,
});
const html = { accept: ['text/html'], maxBytes: 10_000, timeoutMs: 1_000 };
const kindOf = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'ok';
  } catch (e) {
    return e instanceof SafeFetchError ? e.kind : 'unexpected';
  }
};

describe('SafeHttpClient', () => {
  it('fetches an allowed page', async () => {
    const r = await client.fetch(`http://shop.ok.test:${port}/product`, html);
    expect(r.status).toBe(200);
    expect(r.body.toString()).toContain('<title>ok</title>');
  });

  it('follows a redirect to an allowed host and reports the final URL', async () => {
    const r = await client.fetch(`http://shop.ok.test:${port}/redirect-ok`, html);
    expect(r.finalUrl).toBe(`http://shop.ok.test:${port}/product`);
  });

  it.each([
    ['a private IP literal', 'http://10.0.0.1/'],
    ['cloud metadata', 'http://169.254.169.254/latest/meta-data/'],
    ['IPv6 loopback', 'http://[::1]/'],
    ['a host resolving to a private IP', 'http://evil.test/'],
    ['a host resolving to metadata', 'http://metadata.evil.test/'],
    ['mixed public/private DNS answers', 'http://mixed.evil.test:PORT/product'],
    ['file scheme', 'file:///etc/passwd'],
    ['gopher scheme', 'gopher://shop.ok.test/'],
    ['credentials in URL', 'http://user:pw@shop.ok.test:PORT/product'],
  ])('blocks %s', async (_label, url) => {
    expect(await kindOf(client.fetch(url.replace('PORT', String(port)), html))).toBe(
      'blocked_destination',
    );
  });

  it('re-validates redirects (to a private host)', async () => {
    expect(await kindOf(client.fetch(`http://shop.ok.test:${port}/redirect-private`, html))).toBe(
      'blocked_destination',
    );
  });

  it('re-validates redirects (to cloud metadata)', async () => {
    expect(await kindOf(client.fetch(`http://shop.ok.test:${port}/redirect-metadata`, html))).toBe(
      'blocked_destination',
    );
  });

  it('limits redirects', async () => {
    expect(
      await kindOf(client.fetch(`http://shop.ok.test:${port}/loop`, { ...html, maxRedirects: 3 })),
    ).toBe('too_many_redirects');
  });

  it('caps response size', async () => {
    expect(await kindOf(client.fetch(`http://shop.ok.test:${port}/big`, html))).toBe('too_large');
  });

  it('enforces the content-type allowlist', async () => {
    expect(await kindOf(client.fetch(`http://shop.ok.test:${port}/pdf`, html))).toBe(
      'unsupported_content_type',
    );
  });

  it('times out', async () => {
    expect(
      await kindOf(client.fetch(`http://shop.ok.test:${port}/slow`, { ...html, timeoutMs: 200 })),
    ).toBe('timeout');
  });

  it('reports unknown hosts as DNS failures', async () => {
    expect(await kindOf(client.fetch('http://nope.test/', html))).toBe('dns_failure');
  });

  it('rejects non-default ports in production configuration', async () => {
    const strict = new SafeHttpClient({
      userAgent: 'x',
      resolver,
      isAllowedAddress: (a) => a === '127.0.0.1',
    });
    expect(await kindOf(strict.fetch(`http://shop.ok.test:${port}/product`, html))).toBe(
      'blocked_destination',
    );
  });

  it('pins the connection to the validated IP (DNS rebinding)', async () => {
    let calls = 0;
    // First answer is allowed, any later answer would point to a private address.
    const rebinding: Resolver = () =>
      Promise.resolve([{ address: calls++ === 0 ? '127.0.0.1' : '10.0.0.9', family: 4 }]);
    const pinnedClient = new SafeHttpClient({
      userAgent: 'x',
      resolver: rebinding,
      isAllowedAddress: (a) => a === '127.0.0.1',
      allowNonDefaultPorts: true,
    });
    const r = await pinnedClient.fetch(`http://rebind.test:${port}/product`, html);
    expect(r.status).toBe(200);
    expect(calls).toBe(1); // resolved once, then connected to that exact address
  });
});
