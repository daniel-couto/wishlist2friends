import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * The browser talks only to this origin. Auth and API calls are proxied to the api service, so the
 * session cookie stays first-party, SameSite=Lax works and no CORS is needed (ADR-0017).
 * Rewrites are compiled at build time: build the production image with API_INTERNAL_URL set.
 */
const apiUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

const isDev = process.env.NODE_ENV === 'development';

/**
 * Content Security Policy without nonces: nonces need every page rendered per request, which
 * Partial Prerendering cannot do (node_modules/next/dist/docs/app/guides/content-security-policy.md).
 * Inline scripts are therefore allowed, but every script, style, image, font and request must come
 * from this origin; product images already go through our own image proxy (ADR-0030).
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  // Two years; the site is HTTPS-only behind Cloudflare. Browsers ignore it on plain-HTTP localhost.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  output: 'standalone',
  // Monorepo: trace workspace packages (@w2f/contracts) into the standalone output.
  outputFileTracingRoot: path.join(import.meta.dirname, '../../'),
  poweredByHeader: false,
  typedRoutes: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  rewrites() {
    return Promise.resolve([
      { source: '/api/auth/:path*', destination: `${apiUrl}/api/auth/:path*` },
      { source: '/v1/:path*', destination: `${apiUrl}/v1/:path*` },
      // External uptime monitor: checks tunnel, web, api and database in one request.
      { source: '/health', destination: `${apiUrl}/health` },
    ]);
  },
  headers() {
    return Promise.resolve([
      { source: '/:path*', headers: securityHeaders },
      {
        // The browser must always fetch the newest service worker.
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ]);
  },
};

export default nextConfig;
