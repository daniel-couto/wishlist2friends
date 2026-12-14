/** In-app feedback (ADR-0037): what people tell the maintainer about the app. */
export type FeedbackKind = 'bug' | 'idea' | 'praise' | 'other';
export type FeedbackPlatform = 'web' | 'android';
export type FeedbackStatus = 'new' | 'read' | 'planned' | 'done' | 'dismissed';

export const FEEDBACK_STATUSES: readonly FeedbackStatus[] = [
  'new',
  'read',
  'planned',
  'done',
  'dismissed',
];

/** Closed items leave the inbox and are deleted by the daily purge after the retention period. */
export const isClosed = (status: FeedbackStatus): boolean =>
  status === 'done' || status === 'dismissed';

export interface Feedback {
  readonly id: string;
  readonly userId: string | null;
  readonly kind: FeedbackKind;
  readonly message: string;
  readonly page: string | null;
  readonly platform: FeedbackPlatform;
  readonly appVersion: string | null;
  readonly allowContact: boolean;
  readonly status: FeedbackStatus;
  readonly adminNote: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

const SEGMENT = /^[a-z0-9][a-z0-9-]{0,39}$/;

/**
 * Keeps only the first segment of where the person was ("/listas/7f3c…?x=1" -> "/listas";
 * Android "conta" -> "/conta"). Deeper segments can be list ids or share tokens, which would let
 * anyone reading the inbox open a private list, so they never reach the table.
 */
export function normalizePage(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const path = raw.trim().split(/[?#]/, 1)[0] ?? '';
  if (path === '/') return '/';
  const first = path.split('/').find((s) => s.length > 0);
  if (!first) return null;
  const segment = first.toLowerCase();
  return SEGMENT.test(segment) ? `/${segment}` : null;
}

/** Version strings like "1.4.0 (12)"; anything else is dropped rather than stored verbatim. */
export function normalizeAppVersion(raw: string | null | undefined): string | null {
  const v = raw?.trim();
  return v && /^[0-9A-Za-z.+() -]{1,40}$/.test(v) ? v : null;
}
