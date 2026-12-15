'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { OwnerPool as OwnerPoolDto, StoreSuggestion, WishlistDetail } from '@w2f/contracts';
import { OwnerPool } from '@/components/pools/owner-pool';
import { Button } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formatMoney, t } from '@/i18n';
import { OffersList } from './offers-list';
import { PriceHistory } from './price-history';
import { ItemForm } from './item-form';
import { Price } from './price';
import { StoreSuggestions } from './store-suggestions';

type Item = WishlistDetail['items'][number];

export function OwnerItem({
  item,
  pool,
  hasPix,
  suggestions,
}: {
  item: Item;
  pool: OwnerPoolDto | null;
  hasPix: boolean;
  suggestions: StoreSuggestion[] | null;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (editing) {
    return (
      <li className="rounded-xl border border-accent bg-surface p-4">
        <ItemForm
          initial={{
            ...item,
            priceSource: item.priceSource,
            priceAlertBelowCents: item.priceAlertBelowCents,
          }}
          submitLabel={t.item.save}
          onCancel={() => setEditing(false)}
          onSubmit={async ({ priceSource: _ignored, ...request }) => {
            try {
              await clientFetch(`/v1/wishlists/${item.wishlistId}/items/${item.id}`, {
                method: 'PATCH',
                body: request,
              });
            } catch (err) {
              throw new Error(errorMessage(err));
            }
            setEditing(false);
            router.refresh();
          }}
        />
      </li>
    );
  }

  return (
    <li className="flex gap-4 rounded-xl border border-border bg-surface p-4">
      {item.imageProxyUrl ? (
        <img
          src={item.imageProxyUrl}
          alt=""
          loading="lazy"
          className="size-20 shrink-0 rounded-lg object-contain"
        />
      ) : (
        <div className="size-20 shrink-0 rounded-lg bg-background" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="font-semibold break-words">{item.title}</h3>
        <Price
          cents={item.priceCents}
          currency={item.currency}
          source={item.priceSource}
          capturedAt={item.priceCapturedAt}
        />
        <p className="text-sm text-muted">
          {t.item.priority}: {t.item.priorities[item.priority]} · {t.item.quantity}:{' '}
          {item.desiredQuantity}
          {item.reservedQuantity != null
            ? ` · ${t.item.reservedOfDesired(item.reservedQuantity, item.desiredQuantity)}`
            : ''}
        </p>
        {item.note ? <p className="text-sm">{item.note}</p> : null}
        {item.priceAlertBelowCents != null ? (
          <p className="text-sm">
            {t.item.alertSet(formatMoney(item.priceAlertBelowCents, item.currency ?? 'BRL'))}
          </p>
        ) : null}
        <OffersList offers={item.offers} />
        {item.offerId ? <PriceHistory offerId={item.offerId} /> : null}
        {suggestions ? (
          <StoreSuggestions
            itemId={item.id}
            suggestions={suggestions}
            basePath={`/v1/wishlists/${item.wishlistId}`}
            viewerIsOwner
          />
        ) : null}
        <OwnerPool
          wishlistId={item.wishlistId}
          itemId={item.id}
          pool={pool}
          hasPix={hasPix}
          suggestedCents={item.currency === 'BRL' ? item.priceCents : null}
        />
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-1 pt-1">
          {item.url ? (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="rounded-md px-3 py-2 text-sm underline"
            >
              {t.item.openStore}
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          ) : null}
          <Button variant="ghost" onClick={() => setEditing(true)}>
            {t.item.edit}
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              if (!window.confirm(t.item.removeConfirm)) return;
              try {
                await clientFetch(`/v1/wishlists/${item.wishlistId}/items/${item.id}`, {
                  method: 'DELETE',
                });
                router.refresh();
              } catch (err) {
                setError(errorMessage(err));
              }
            }}
          >
            {t.item.remove}
          </Button>
        </div>
      </div>
    </li>
  );
}
