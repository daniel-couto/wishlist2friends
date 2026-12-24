import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { MyReservationListSchema, type MyReservation } from '@w2f/contracts';
import { ReservationCard } from '@/components/reservations/reservation-card';
import { RemovedReservations } from '@/components/reservations/removed-reservations';
import { buttonClass } from '@/components/ui/button';
import { serverGet } from '@/lib/server-api';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.reservations.title, robots: { index: false } };

function Group({ title, items }: { title: string; items: MyReservation[] }) {
  if (items.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="space-y-3" aria-label={title}>
        {items.map((r) => (
          <ReservationCard key={r.itemId} reservation={r} />
        ))}
      </ul>
    </section>
  );
}

async function Reservations() {
  const data = await serverGet('/v1/reservations', MyReservationListSchema, {
    returnTo: '/presentear/reservas',
  });
  if (!data) return null;
  return (
    <>
      <RemovedReservations removed={data.removed} />
      {data.items.length === 0 ? (
        <div className="space-y-4">
          <p className="text-muted">{t.reservations.empty}</p>
          <Link href="/amigos" className={buttonClass('secondary')}>
            {t.reservations.seeFriends}
          </Link>
        </div>
      ) : (
        <>
          <Group title={t.reservations.toBuy} items={data.items.filter((r) => !r.purchasedAt)} />
          <Group title={t.reservations.bought} items={data.items.filter((r) => r.purchasedAt)} />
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
