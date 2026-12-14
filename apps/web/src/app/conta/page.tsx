import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AccountActions } from '@/components/account-actions';
import { Card } from '@/components/ui/card';
import { requireUser } from '@/lib/session';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.account.title };

async function Account() {
  const user = await requireUser('/conta');
  return (
    <Card>
      <dl className="mb-6 space-y-1">
        <dt className="text-sm text-muted">{t.auth.name}</dt>
        <dd className="font-medium">{user.name}</dd>
        <dt className="pt-2 text-sm text-muted">{t.auth.email}</dt>
        <dd className="font-medium">{user.email}</dd>
      </dl>
      <p className="mb-6">
        <Link href="/conta/pix" className="font-semibold underline">
          {t.pix.accountLink}
        </Link>
      </p>
      <p className="mb-6">
        <Link href="/feedback?de=/conta" className="font-semibold underline">
          {t.feedback.accountLink}
        </Link>
      </p>
      <AccountActions />
    </Card>
  );
}

export default function AccountPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.account.title}</h1>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <Account />
      </Suspense>
    </div>
  );
}
