import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.auth.resetTitle, referrer: 'no-referrer' };

async function Form({
  searchParams,
}: {
  searchParams: PageProps<'/redefinir-senha'>['searchParams'];
}) {
  const { token, error } = await searchParams;
  const value = typeof token === 'string' && !error ? token : null;
  return <ResetPasswordForm token={value} />;
}

export default function ResetPasswordPage({ searchParams }: PageProps<'/redefinir-senha'>) {
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-bold">{t.auth.resetTitle}</h1>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
