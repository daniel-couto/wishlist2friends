import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.auth.forgotTitle };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-bold">{t.auth.forgotTitle}</h1>
      <p className="text-muted">{t.auth.forgotLead}</p>
      <ForgotPasswordForm />
    </div>
  );
}
