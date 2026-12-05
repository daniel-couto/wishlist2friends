/** Accepts only same-site paths ("/x"), never "//evil.com" or "https://…", to avoid open redirects. */
export function safeNextPath(
  value: string | string[] | undefined | null,
  fallback = '/listas',
): string {
  const v = Array.isArray(value) ? value[0] : value;
  if (!v || !v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\')) return fallback;
  return v;
}
