/** Postgres SQLSTATE 23505 = unique_violation. Drizzle may wrap the driver error in `cause`. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  for (let e: unknown = error, depth = 0; e && depth < 3; depth++) {
    if (typeof e === 'object' && 'code' in e && e.code === '23505') {
      return constraint === undefined || (e as { constraint?: unknown }).constraint === constraint;
    }
    e = typeof e === 'object' && 'cause' in e ? e.cause : undefined;
  }
  return false;
}
