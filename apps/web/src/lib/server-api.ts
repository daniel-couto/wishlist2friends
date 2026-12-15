import 'server-only';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import type { z } from 'zod';
import { toApiError } from './api-error';

const API_URL = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

/**
 * Server-side GET against the api, forwarding the visitor's cookies. Never cached: every
 * response is per-viewer (reservations, ownership). Must be called inside a <Suspense> boundary.
 */
export async function serverGet<S extends z.ZodType>(
  path: string,
  schema: S,
  options: {
    onUnauthorized?: 'redirect' | 'null';
    /** 'null' for optional sections the viewer may not be allowed to see (403). */
    onForbidden?: 'throw' | 'null';
    returnTo?: string;
  } = {},
): Promise<z.infer<S> | null> {
  const cookieHeader = (await cookies()).toString();
  const response = await fetch(`${API_URL}${path}`, {
    headers: cookieHeader ? { cookie: cookieHeader } : {},
    cache: 'no-store',
  });
  if (response.status === 401) {
    if (options.onUnauthorized === 'null') return null;
    redirect(options.returnTo ? `/entrar?next=${encodeURIComponent(options.returnTo)}` : '/entrar');
  }
  if (response.status === 403 && options.onForbidden === 'null') return null;
  if (response.status === 404) notFound();
  if (!response.ok) throw await toApiError(response);
  return schema.parse(await response.json());
}
