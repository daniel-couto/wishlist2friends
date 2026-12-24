'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

export function ReservationActions({
  itemId,
  title,
  purchased,
}: {
  itemId: string;
  /** null when the viewer can no longer see the item. */
  title: string | null;
  purchased: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const suffix = title ? <span className="sr-only">{t.reservations.of(title)}</span> : null;

  async function run(call: () => Promise<void>) {
    setPending(true);
    setError(null);
    try {
      await call();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
      router.refresh();
    }
  }

  function cancel() {
    const question = title
      ? t.reservations.cancelConfirm(title)
      : t.reservations.unavailableCancelConfirm;
    if (!window.confirm(question)) return;
    void run(() => clientFetch(`/v1/reservations/${itemId}`, { method: 'DELETE' }));
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={purchased ? 'secondary' : 'primary'}
          disabled={pending}
          onClick={() =>
            void run(() =>
              clientFetch(`/v1/reservations/${itemId}/purchased`, {
                method: 'PUT',
                body: { purchased: !purchased },
              }),
            )
          }
        >
          {purchased ? t.reservations.unmarkBought : t.reservations.markBought}
          {suffix}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={cancel}>
          {t.shared.cancelReservation}
          {suffix}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
