'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

export function ReserveControls({
  basePath,
  returnTo,
  itemId,
  desired,
  reserved,
  mine,
  signedIn,
  doneHref,
}: {
  /** `/v1/shared/<token>` or `/v1/friend-wishlists/<id>` */
  basePath: string;
  returnTo: string;
  itemId: string;
  desired: number;
  reserved: number;
  mine: number;
  signedIn: boolean;
  /** Where to go after reserving, on pages that drop the item once it is reserved. */
  doneHref?: '/presentear/reservas';
}) {
  const router = useRouter();
  const selectId = useId();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const othersReserved = reserved - mine;
  const maxForMe = desired - othersReserved;
  const [quantity, setQuantity] = useState(Math.max(1, Math.min(mine || 1, maxForMe)));
  const path = `${basePath}/items/${itemId}/reservation`;

  if (!signedIn) {
    return (
      <Link
        href={`/entrar?next=${encodeURIComponent(returnTo)}`}
        className={buttonClass('secondary')}
      >
        {t.shared.signInToReserve}
      </Link>
    );
  }

  async function call(method: 'PUT' | 'DELETE') {
    setPending(true);
    setError(null);
    try {
      await clientFetch(path, method === 'PUT' ? { method, body: { quantity } } : { method });
      if (doneHref && method === 'PUT') router.push(doneHref);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      router.refresh(); // someone else may have reserved meanwhile: show the current state
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {maxForMe > 1 ? (
          <>
            <label htmlFor={selectId} className="text-sm">
              Quantas?
            </label>
            <select
              id={selectId}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="min-h-11 rounded-lg border border-border bg-surface px-2"
            >
              {Array.from({ length: maxForMe }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </>
        ) : null}
        {maxForMe > 0 && quantity !== mine ? (
          <Button disabled={pending} onClick={() => call('PUT')}>
            {mine > 0 ? t.item.save : t.shared.reserve}
          </Button>
        ) : null}
        {mine > 0 ? (
          <Button variant="ghost" disabled={pending} onClick={() => call('DELETE')}>
            {t.shared.cancelReservation}
          </Button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
