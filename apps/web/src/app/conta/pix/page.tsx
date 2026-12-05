import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { MyPaymentDetailsSchema } from '@w2f/contracts';
import { PaymentDetailsForm } from '@/components/pools/payment-details-form';
import { Card } from '@/components/ui/card';
import { serverGet } from '@/lib/server-api';
import { formatDateTime, t } from '@/i18n';

export const metadata: Metadata = { title: t.pix.title };

async function Pix() {
  const current = await serverGet('/v1/me/payment-details', MyPaymentDetailsSchema, {
    returnTo: '/conta/pix',
  });
  if (!current) return null;
  return (
    <>
      <Card>
        {current.details ? null : <p className="mb-4">{t.pix.none}</p>}
        <PaymentDetailsForm current={current} />
      </Card>
      {current.history.length > 0 ? (
        <Card>
          <h2 className="mb-3 text-lg font-semibold">{t.pix.history}</h2>
          <ul className="space-y-1 text-sm">
            {current.history.map((h) => (
              <li key={`${h.changedAt}-${h.action}`}>
                {formatDateTime(h.changedAt)}: {t.pix.historyItem(h.action, h.maskedKey)}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}

export default function PixPage() {
  return (
    <div className="space-y-6">
      <Link href="/conta" className="text-sm underline">
        ← {t.account.title}
      </Link>
      <h1 className="text-2xl font-bold">{t.pix.title}</h1>
      <p className="text-muted">{t.pix.lead}</p>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <Pix />
      </Suspense>
    </div>
  );
}
