import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import {
  GiftNoteBoxSchema,
  MyReservationListSchema,
  type MyReservation,
  type WrittenGiftNote,
} from '@w2f/contracts';
import { GiftNote } from '@/components/reservations/gift-note';
import { ReservationCard } from '@/components/reservations/reservation-card';
import { RemovedReservations } from '@/components/reservations/removed-reservations';
import { buttonClass } from '@/components/ui/button';
import { serverGet } from '@/lib/server-api';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.reservations.title, robots: { index: false } };

function Group({
  title,
  items,
  notes,
}: {
  title: string;
  items: MyReservation[];
  notes: WrittenGiftNote[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="space-y-3" aria-label={title}>
        {items.map((r) => (
          <ReservationCard
            key={r.itemId}
            reservation={r}
            note={notes.find((n) => n.itemId === r.itemId) ?? null}
          />
        ))}
      </ul>
    </section>
  );
}

/** Undelivered notes whose reservation is gone, or whose list is hidden now: the card cannot show them. */
function LooseNotes({ notes }: { notes: WrittenGiftNote[] }) {
  if (notes.length === 0) return null;
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{t.notes.looseTitle}</h2>
        <p className="text-sm text-muted">{t.notes.looseHelp}</p>
      </div>
      <ul className="space-y-3" aria-label={t.notes.looseTitle}>
        {notes.map((n) => (
          <li key={n.id} className="space-y-2 rounded-xl border border-border bg-surface p-4">
            <h3 className="font-semibold break-words">{n.itemTitle}</h3>
            <p className="text-sm break-words text-muted">{t.notes.toWhom(n.toName)}</p>
            <GiftNote itemId={null} title={n.itemTitle} toName={n.toName} note={n} canDeliver />
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Reservations() {
  const returnTo = '/presentear/reservas';
  const [data, box] = await Promise.all([
    serverGet('/v1/reservations', MyReservationListSchema, { returnTo }),
    serverGet('/v1/gift-notes', GiftNoteBoxSchema, { returnTo }),
  ]);
  if (!data || !box) return null;
  const notes = box.written;
  const onCards = new Set(data.items.filter((r) => r.gift).map((r) => r.itemId));
  const loose = notes.filter((n) => !n.deliveredAt && !(n.itemId && onCards.has(n.itemId)));
  return (
    <>
      <RemovedReservations removed={data.removed} />
      <LooseNotes notes={loose} />
      {data.items.length === 0 ? (
        <div className="space-y-4">
          <p className="text-muted">{t.reservations.empty}</p>
          <Link href="/amigos" className={buttonClass('secondary')}>
            {t.reservations.seeFriends}
          </Link>
        </div>
      ) : (
        <>
          <Group
            title={t.reservations.toBuy}
            items={data.items.filter((r) => !r.purchasedAt)}
            notes={notes}
          />
          <Group
            title={t.reservations.bought}
            items={data.items.filter((r) => r.purchasedAt)}
            notes={notes}
          />
        </>
      )}
    </>
  );
}

export default function MyReservationsPage() {
  return (
    <div className="space-y-6">
      <Link href="/presentear" className="text-sm underline">
        ← {t.reservations.back}
      </Link>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">{t.reservations.title}</h1>
        <p className="text-muted">{t.reservations.lead}</p>
      </div>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <Reservations />
      </Suspense>
    </div>
  );
}
