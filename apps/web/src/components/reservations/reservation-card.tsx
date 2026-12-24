import type { MyReservation, WrittenGiftNote } from '@w2f/contracts';
import Link from 'next/link';
import { Price } from '@/components/items/price';
import { t } from '@/i18n';
import { GiftNote } from './gift-note';
import { ReservationActions } from './reservation-actions';

/** One thing the viewer promised to give. */
export function ReservationCard({
  reservation: r,
  note,
}: {
  reservation: MyReservation;
  note: WrittenGiftNote | null;
}) {
  const { gift } = r;
  if (!gift) {
    return (
      <li className="space-y-2 rounded-xl border border-border bg-surface p-4">
        <h3 className="font-semibold">{t.reservations.unavailable}</h3>
        <p className="text-sm text-muted">{t.reservations.unavailableHelp(r.ownerName)}</p>
        <ReservationActions itemId={r.itemId} title={null} purchased={r.purchasedAt !== null} />
      </li>
    );
  }
  const listHref = gift.friendWishlistId
    ? (`/amigos/listas/${gift.friendWishlistId}` as const)
    : (`/l/${gift.shareToken}` as const);
  return (
    <li className="flex gap-4 rounded-xl border border-border bg-surface p-4">
      {gift.imageProxyUrl ? (
        <img
          src={gift.imageProxyUrl}
          alt=""
          loading="lazy"
          className="size-20 shrink-0 rounded-lg object-contain"
        />
      ) : (
        <div className="size-20 shrink-0 rounded-lg bg-background" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1 space-y-2">
        <h3 className="font-semibold break-words">{gift.title}</h3>
        <p className="text-sm break-words text-muted">
          {t.reservations.forWhom(r.ownerName, gift.listTitle)}
        </p>
        {r.quantity > 1 ? (
          <p className="text-sm font-medium">{t.reservations.quantity(r.quantity)}</p>
        ) : null}
        <Price
          cents={gift.priceCents}
          currency={gift.currency}
          source={gift.priceSource}
          capturedAt={gift.priceCapturedAt}
          viewerIsOwner={false}
        />
        {gift.note ? <p className="text-sm break-words">{gift.note}</p> : null}
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {gift.url ? (
            <a
              href={gift.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-block underline"
            >
              {t.item.openStore}
              <span className="sr-only">{t.reservations.of(gift.title)} (abre em nova aba)</span>
            </a>
          ) : null}
          <Link href={listHref} className="inline-block underline">
            {t.reservations.seeList}
            <span className="sr-only">{t.reservations.of(gift.title)}</span>
          </Link>
        </p>
        <ReservationActions
          itemId={r.itemId}
          title={gift.title}
          purchased={r.purchasedAt !== null}
        />
        {/* Notes are between friends; through the link there is no way to write one. */}
        {gift.friendWishlistId || note ? (
          <GiftNote
            itemId={r.itemId}
            title={gift.title}
            toName={r.ownerName}
            note={note}
            canDeliver={r.purchasedAt !== null}
          />
        ) : null}
      </div>
    </li>
  );
}
