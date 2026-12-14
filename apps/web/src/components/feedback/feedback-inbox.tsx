'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import type {
  AdminFeedback,
  AdminFeedbackList,
  FeedbackKind,
  FeedbackStatus,
} from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SelectField, TextAreaField, TextField } from '@/components/ui/field';
import { ApiError, toApiError } from '@/lib/api-error';
import { formText } from '@/lib/form';
import { t } from '@/i18n';

const STORAGE_KEY = 'w2f.adminToken';
const STATUSES: FeedbackStatus[] = ['new', 'read', 'planned', 'done', 'dismissed'];
const KINDS: FeedbackKind[] = ['bug', 'idea', 'praise', 'other'];
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

async function adminFetch<T>(
  token: string,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(path, {
    method: init.method ?? 'GET',
    headers: {
      'x-admin-token': token,
      ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: 'omit',
    cache: 'no-store',
  });
  if (!response.ok) throw await toApiError(response);
  return (await response.json()) as T;
}

/**
 * The maintainer's inbox (ADR-0037). The admin token is kept in sessionStorage only: it leaves
 * with the tab, and it is sent as a header, never in a URL.
 */
const tokenListeners = new Set<() => void>();
const tokenStore = {
  subscribe: (listener: () => void) => {
    tokenListeners.add(listener);
    return () => {
      tokenListeners.delete(listener);
    };
  },
  get: () => sessionStorage.getItem(STORAGE_KEY),
  set: (value: string | null) => {
    if (value) sessionStorage.setItem(STORAGE_KEY, value);
    else sessionStorage.removeItem(STORAGE_KEY);
    tokenListeners.forEach((l) => l());
  },
};

export function FeedbackInbox() {
  const token = useSyncExternalStore(tokenStore.subscribe, tokenStore.get, () => null);
  const [status, setStatus] = useState<FeedbackStatus | ''>('new');
  const [kind, setKind] = useState<FeedbackKind | ''>('');
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<AdminFeedbackList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const query = new URLSearchParams();
    if (status) query.set('status', status);
    if (kind) query.set('kind', kind);
    adminFetch<AdminFeedbackList>(token, `/v1/admin/feedback?${query.toString()}`).then(
      (list) => {
        if (cancelled) return;
        setData(list);
        setError(null);
      },
      (err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          tokenStore.set(null);
          setError(t.feedbackAdmin.badToken);
        } else {
          setError(err instanceof Error ? err.message : t.errors.generic);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, status, kind, version]);

  if (!token) {
    return (
      <form
        className="max-w-md space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const value = formText(new FormData(e.currentTarget), 'token').trim();
          if (!value) return;
          tokenStore.set(value);
        }}
      >
        {error ? <Alert>{error}</Alert> : null}
        <TextField
          label={t.feedbackAdmin.tokenLabel}
          hint={t.feedbackAdmin.tokenHint}
          name="token"
          type="password"
          autoComplete="off"
          required
        />
        <Button type="submit">{t.feedbackAdmin.open}</Button>
      </form>
    );
  }

  const update = async (
    id: string,
    changes: { status?: FeedbackStatus; adminNote?: string | null },
  ) => {
    const saved = await adminFetch<AdminFeedback>(token, `/v1/admin/feedback/${id}`, {
      method: 'PATCH',
      body: changes,
    });
    reload();
    return saved;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-44">
          <SelectField
            label={t.feedbackAdmin.filterStatus}
            value={status}
            onChange={(e) => setStatus(e.target.value as FeedbackStatus | '')}
            options={[
              { value: '', label: t.feedbackAdmin.all },
              ...STATUSES.map((s) => ({
                value: s,
                label: `${t.feedbackAdmin.statuses[s] ?? s} (${data?.counts[s] ?? 0})`,
              })),
            ]}
          />
        </div>
        <div className="w-44">
          <SelectField
            label={t.feedbackAdmin.filterKind}
            value={kind}
            onChange={(e) => setKind(e.target.value as FeedbackKind | '')}
            options={[
              { value: '', label: t.feedbackAdmin.all },
              ...KINDS.map((k) => ({ value: k, label: t.feedback.kinds[k] ?? k })),
            ]}
          />
        </div>
        <Button variant="secondary" onClick={reload}>
          {t.feedbackAdmin.refresh}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            tokenStore.set(null);
            setData(null);
          }}
        >
          {t.feedbackAdmin.lock}
        </Button>
      </div>
      {error ? <Alert>{error}</Alert> : null}
      {data && data.items.length === 0 ? (
        <p className="text-muted">{t.feedbackAdmin.empty}</p>
      ) : null}
      <ul className="space-y-4">
        {data?.items.map((item) => (
          <FeedbackItem key={item.id} item={item} onUpdate={update} />
        ))}
      </ul>
      <p className="text-sm text-muted">{t.feedbackAdmin.retentionHint}</p>
    </div>
  );
}

function FeedbackItem({
  item,
  onUpdate,
}: {
  item: AdminFeedback;
  onUpdate: (
    id: string,
    changes: { status?: FeedbackStatus; adminNote?: string | null },
  ) => Promise<AdminFeedback>;
}) {
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const run = async (changes: { status?: FeedbackStatus; adminNote?: string | null }) => {
    try {
      await onUpdate(item.id, changes);
      setMessage({ tone: 'success', text: t.feedbackAdmin.saved });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : t.errors.generic });
    }
  };
  const sender =
    item.contactEmail ?? (item.signedIn ? t.feedbackAdmin.signedIn : t.feedbackAdmin.anonymous);
  return (
    <li className="space-y-3 rounded-xl border border-border bg-surface p-4">
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
        <span className="font-semibold text-foreground">
          {t.feedback.kinds[item.kind] ?? item.kind}
        </span>
        <span>{dateTime.format(new Date(item.createdAt))}</span>
        <span>
          {item.platform}
          {item.appVersion ? ` ${item.appVersion}` : ''}
        </span>
        {item.page ? <code>{item.page}</code> : null}
        <span>{sender}</span>
      </p>
      <p className="whitespace-pre-wrap break-words">{item.message}</p>
      <div className="flex flex-wrap items-center gap-2">
        {STATUSES.map((s) => (
          <Button
            key={s}
            variant={s === item.status ? 'primary' : 'secondary'}
            aria-pressed={s === item.status}
            onClick={() => void run({ status: s })}
          >
            {t.feedbackAdmin.statuses[s] ?? s}
          </Button>
        ))}
        {item.contactEmail ? (
          <a
            className="font-semibold underline"
            href={`mailto:${item.contactEmail}?subject=${encodeURIComponent('Seu feedback no Wish2Friends')}`}
          >
            {t.feedbackAdmin.reply}
          </a>
        ) : null}
      </div>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run({ adminNote: formText(new FormData(e.currentTarget), 'note') || null });
        }}
      >
        <TextAreaField
          label={t.feedbackAdmin.note}
          name="note"
          defaultValue={item.adminNote ?? ''}
          maxLength={2000}
          rows={2}
        />
        <Button type="submit" variant="secondary">
          {t.feedbackAdmin.save}
        </Button>
      </form>
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
    </li>
  );
}
