'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { OwnerPool as OwnerPoolDto } from '@w2f/contracts';
import { decimalTextToCents } from '@w2f/domain';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { ApiError } from '@/lib/api-error';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formText } from '@/lib/form';
import { formatDate, formatMoney, t } from '@/i18n';
import { PoolProgress } from './progress';
import { SafetyBriefingDialog } from './safety-briefing-dialog';

/** Owner side of an item's pool: create it, follow declarations, confirm or reject them. */
export function OwnerPool({
  wishlistId,
  itemId,
  pool,
  hasPix,
  suggestedCents,
}: {
  wishlistId: string;
  itemId: string;
  pool: OwnerPoolDto | null;
  hasPix: boolean;
  suggestedCents: number | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  // Target waiting for the owner briefing; the pool is created right after it is accepted.
  const [briefingFor, setBriefingFor] = useState<number | null>(null);

  async function call(path: string, method: string, body?: unknown) {
    setError(null);
    try {
      await clientFetch(path, body === undefined ? { method } : { method, body });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function create(targetCents: number) {
    setError(null);
    try {
      await clientFetch(`/v1/wishlists/${wishlistId}/items/${itemId}/pool`, {
        method: 'POST',
        body: { targetCents },
      });
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.type === 'safety_briefing_required') {
        setBriefingFor(targetCents);
      } else {
        setError(errorMessage(err));
      }
    }
  }

  const errorLine = error ? (
    <p role="alert" className="text-sm text-danger">
      {error}
    </p>
  ) : null;

  if (!pool) {
    if (!creating) {
      return (
        <Button variant="ghost" onClick={() => setCreating(true)}>
          {t.pool.create}
        </Button>
      );
    }
    if (!hasPix) {
      return (
        <p className="text-sm">
          {t.pool.needPix}{' '}
          <Link href="/conta/pix" className="font-semibold underline">
            {t.pool.needPixLink}
          </Link>
        </p>
      );
    }
    return (
      <form
        className="space-y-2"
        aria-label={t.pool.create}
        onSubmit={async (e) => {
          e.preventDefault();
          const targetCents = decimalTextToCents(formText(new FormData(e.currentTarget), 'target'));
          if (targetCents == null || targetCents <= 0) {
            setError(t.pool.invalidAmount);
            return;
          }
          await create(targetCents);
        }}
      >
        <TextField
          label={t.pool.target}
          name="target"
          inputMode="decimal"
          required
          defaultValue={suggestedCents ? (suggestedCents / 100).toFixed(2).replace('.', ',') : ''}
        />
        {errorLine}
        {briefingFor !== null ? (
          <SafetyBriefingDialog
            role="owner"
            onAccepted={() => void create(briefingFor)}
            onClose={() => setBriefingFor(null)}
          />
        ) : null}
        <div className="flex gap-2">
          <Button type="submit">{t.pool.createSubmit}</Button>
          <Button variant="ghost" onClick={() => setCreating(false)}>
            {t.report.cancel}
          </Button>
        </div>
      </form>
    );
  }

  const base = `/v1/pools/${pool.id}`;
  return (
    <section
      aria-label={t.pool.title}
      className="space-y-3 rounded-lg border border-border bg-background p-3"
    >
      <h4 className="font-semibold">
        {t.pool.title}
        {pool.status === 'closed' ? (
          <span className="ml-2 text-sm font-normal text-muted">({t.pool.closed})</span>
        ) : null}
      </h4>
      <PoolProgress {...pool} />
      <p className="text-sm text-muted">{t.pool.ownerHelp}</p>
      {pool.contributions.length === 0 ? (
        <p className="text-sm">{t.pool.noContributions}</p>
      ) : (
        <ul className="space-y-2" aria-label={t.pool.contributions}>
          {pool.contributions.map((c) => (
            <li
              key={c.id}
              className="space-y-1 rounded-md border border-border bg-surface p-2 text-sm"
            >
              <p>
                <strong>{c.contributorName ?? t.pool.anonymous}</strong> ·{' '}
                {formatMoney(c.amountCents, 'BRL')} · {formatDate(c.declaredAt)} ·{' '}
                {t.pool.status[c.status]}
              </p>
              {c.message ? <p className="italic">“{c.message}”</p> : null}
              <div className="flex flex-wrap gap-1">
                {c.status !== 'confirmed' ? (
                  <Button
                    variant="secondary"
                    onClick={() => call(`${base}/contributions/${c.id}/confirm`, 'POST')}
                  >
                    {t.pool.confirm}
                  </Button>
                ) : null}
                {c.status !== 'rejected' ? (
                  <Button
                    variant="ghost"
                    onClick={() => call(`${base}/contributions/${c.id}/reject`, 'POST')}
                  >
                    {t.pool.reject}
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {errorLine}
      <Button
        variant="ghost"
        onClick={() => call(base, 'PATCH', { status: pool.status === 'open' ? 'closed' : 'open' })}
      >
        {pool.status === 'open' ? t.pool.close : t.pool.reopen}
      </Button>
    </section>
  );
}
