import ipaddr from 'ipaddr.js';

/**
 * SSRF guard: only globally routable unicast addresses may be contacted.
 * Allowlist (range === 'unicast') instead of a blocklist, so new special ranges are blocked by default.
 * Covers loopback, RFC 1918, link-local (incl. 169.254.169.254 cloud metadata), CGNAT, multicast,
 * reserved, unique-local IPv6, and IPv4-mapped IPv6 forms of all of these.
 */
export function isPublicAddress(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  let ip = ipaddr.parse(address);
  if (ip.kind() === 'ipv6' && (ip as ipaddr.IPv6).isIPv4MappedAddress()) {
    ip = (ip as ipaddr.IPv6).toIPv4Address();
  }
  return ip.range() === 'unicast';
}
