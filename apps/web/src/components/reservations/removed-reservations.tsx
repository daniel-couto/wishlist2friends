'use client';

import type { RemovedReservation } from '@w2f/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

/** Items the viewer had reserved and the owner deleted: without this they would just vanish. */
export function RemovedReservations({ removed }: { removed: RemovedReservation[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (removed.length === 0) return null;

  async function dismiss(id: string) {
    setPending(true);
    setError(null);
    try {
      await clientFetch(`/v1/reservations/removed/${id}`, { method: 'DELETE' });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
      router.refresh();
    }
  }

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{t.reservations.removedTitle}</h2>
      <ul className="space-y-3" aria-label={t.reservations.removedTitle}>
        {removed.map((r) => (
          <li
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-4"
          >
            <div className="min-w-0">
              <h3 className="font-semibold break-words">{r.itemTitle}</h3>
              <p className="text-sm text-muted">
                {t.reservations.removedItem(r.ownerName)}
                {r.purchased ? ` ${t.reservations.removedBought}` : null}
              </p>
            </div>
            <Button variant="secondary" disabled={pending} onClick={() => void dismiss(r.id)}>
              {t.reservations.dismiss}
              <span className="sr-only">{t.reservations.of(r.itemTitle)}</span>
            </Button>
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </section>
  );
}
