import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SignInForm } from '@/components/auth/sign-in-form';
import { isGoogleSignInEnabled } from '@/lib/features';
import { safeNextPath } from '@/lib/safe-redirect';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.auth.signInTitle };

async function Form({ searchParams }: { searchParams: PageProps<'/entrar'>['searchParams'] }) {
  const [params, googleEnabled] = await Promise.all([searchParams, isGoogleSignInEnabled()]);
  return (
    <SignInForm
      next={safeNextPath(params.next)}
      googleEnabled={googleEnabled}
      googleError={typeof params.error === 'string' ? params.error : undefined}
    />
  );
}

export default function SignInPage({ searchParams }: PageProps<'/entrar'>) {
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-bold">{t.auth.signInTitle}</h1>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
