'use client';

import type { ReceivedGiftNote } from '@w2f/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ReportButton } from '@/components/shared/report-button';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formatDate, t } from '@/i18n';

/** Notes that came with gifts the viewer already received (ADR-0049). */
export function ReceivedNotes({ notes }: { notes: ReceivedGiftNote[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (notes.length === 0) return null;

  async function erase(id: string) {
    if (!window.confirm(t.notes.eraseConfirm)) return;
    setPending(true);
    setError(null);
    try {
      await clientFetch(`/v1/gift-notes/${id}`, { method: 'DELETE' });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
      router.refresh();
    }
  }

  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">{t.notes.receivedTitle}</h2>
      <ul className="divide-y divide-border" aria-label={t.notes.receivedTitle}>
        {notes.map((n) => (
          <li key={n.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
            <p className="break-words whitespace-pre-line">{n.message}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm break-words text-muted">
                {t.notes.from(n.fromName, n.itemTitle, formatDate(n.deliveredAt))}
              </p>
              <Button variant="ghost" disabled={pending} onClick={() => void erase(n.id)}>
                {t.notes.erase}
                <span className="sr-only">{t.reservations.of(n.itemTitle)}</span>
              </Button>
            </div>
            <ReportButton path={`/v1/gift-notes/${n.id}/report`} label={t.notes.report} />
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </Card>
  );
}
