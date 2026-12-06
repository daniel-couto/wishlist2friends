import type { FastifyRequest } from 'fastify';

/**
 * The visitor's IP for rate limiting. Behind Cloudflare the edge overwrites CLIENT_IP_HEADER
 * (cf-connecting-ip), while x-forwarded-for keeps whatever the client sent first, so
 * `request.ip` (leftmost forwarded address) can be spoofed to dodge a per-IP limit (ADR-0030).
 */
export function clientIp(request: FastifyRequest, header: string): string {
  const raw = request.headers[header];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.split(',')[0]?.trim();
  return value || request.ip;
}
