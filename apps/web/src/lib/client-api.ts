'use client';

import { ApiError, toApiError } from './api-error';
import { t } from '@/i18n';

/**
 * Browser-side calls go to this same origin; Next rewrites /v1 and /api/auth to the api.
 * The session cookie is sent automatically (same origin).
 */
export async function clientFetch<T = void>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: init.method ?? 'GET',
      headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, 'network', t.errors.network);
  }
  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : t.errors.generic;
}
