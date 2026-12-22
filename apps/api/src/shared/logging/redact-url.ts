/**
 * Request URLs can carry bearer secrets: share-link and invite tokens grant access to a list or a
 * friendship, and e-mail links carry one-time tokens. Logs must never hold them (ADR-0030).
 */
const SECRET_PATH_PREFIXES = [
  '/v1/shared/',
  '/v1/friends/invites/',
  '/v1/friends/request-links/',
  '/api/auth/reset-password/',
];
const SECRET_QUERY_KEYS = new Set(['token', 'code', 'state', 'sig', 'signature']);
const REDACTED = '[redacted]';

export function redactUrl(url: string): string {
  const queryStart = url.indexOf('?');
  let path = queryStart === -1 ? url : url.slice(0, queryStart);
  const query = queryStart === -1 ? '' : url.slice(queryStart + 1);

  for (const prefix of SECRET_PATH_PREFIXES) {
    if (path.startsWith(prefix)) {
      const rest = path.slice(prefix.length);
      const slash = rest.indexOf('/');
      path = prefix + REDACTED + (slash === -1 ? '' : rest.slice(slash));
      break;
    }
  }
  if (!query) return path;

  const params = query.split('&').map((pair) => {
    const eq = pair.indexOf('=');
    const key = eq === -1 ? pair : pair.slice(0, eq);
    return eq !== -1 && SECRET_QUERY_KEYS.has(decodeURIComponentSafe(key).toLowerCase())
      ? `${key}=${REDACTED}`
      : pair;
  });
  return `${path}?${params.join('&')}`;
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
