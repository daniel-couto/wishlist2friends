import { t } from '@/i18n';

/** Error from the api (RFC 9457 problem) or Better Auth (`{ code, message }`). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly type: string | undefined,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ErrorBody {
  type?: unknown;
  title?: unknown;
  code?: unknown;
  message?: unknown;
}

export async function toApiError(response: Response): Promise<ApiError> {
  let body: ErrorBody = {};
  try {
    body = (await response.json()) as ErrorBody;
  } catch {
    // Not JSON (e.g. a proxy error page): fall through to the generic message.
  }
  const type =
    typeof body.type === 'string'
      ? body.type
      : typeof body.code === 'string'
        ? body.code
        : undefined;
  return new ApiError(response.status, type, userMessage(response.status, type, body));
}

function userMessage(status: number, type: string | undefined, body: ErrorBody): string {
  if (type && t.errors.byType[type]) return t.errors.byType[type];
  if (status === 429) return t.errors.rateLimited;
  // Problem titles from our api are already user-facing pt-BR copy.
  if (typeof body.title === 'string' && status < 500) return body.title;
  return t.errors.generic;
}
