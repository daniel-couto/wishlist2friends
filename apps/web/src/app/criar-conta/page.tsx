import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SignUpForm } from '@/components/auth/sign-up-form';
import { isGoogleSignInEnabled } from '@/lib/features';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.auth.signUpTitle };

async function Form() {
  return <SignUpForm googleEnabled={await isGoogleSignInEnabled()} />;
}

export default function SignUpPage() {
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-bold">{t.auth.signUpTitle}</h1>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <Form />
      </Suspense>
    </div>
  );
}
