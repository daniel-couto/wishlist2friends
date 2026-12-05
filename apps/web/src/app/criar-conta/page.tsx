import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SignUpForm } from '@/components/auth/sign-up-form';
import { isGoogleSignInEnabled } from '@/lib/features';
import { safeNextPath } from '@/lib/safe-redirect';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.auth.signUpTitle };

async function Form({ searchParams }: { searchParams: PageProps<'/criar-conta'>['searchParams'] }) {
  const [params, googleEnabled] = await Promise.all([searchParams, isGoogleSignInEnabled()]);
  return <SignUpForm googleEnabled={googleEnabled} next={safeNextPath(params.next)} />;
}

export default function SignUpPage({ searchParams }: PageProps<'/criar-conta'>) {
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-bold">{t.auth.signUpTitle}</h1>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
