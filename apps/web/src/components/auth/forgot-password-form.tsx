'use client';

import { useLayoutEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // cacheComponents keeps this route alive in <Activity> after navigation (Next docs:
  // app/guides/preserving-ui-state.md). Reset the one-shot result before the route is hidden, so
  // coming back shows the form again instead of the old "sent" message.
  useLayoutEffect(
    () => () => {
      setSent(false);
      setError(null);
    },
    [],
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await clientFetch('/api/auth/request-password-reset', {
        method: 'POST',
        body: { email: form.get('email'), redirectTo: '/redefinir-senha' },
      });
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div className="space-y-4">
        <Alert tone="success">{t.auth.forgotSent}</Alert>
        <Button type="button" variant="secondary" className="w-full" onClick={() => setSent(false)}>
          {t.auth.forgotAgain}
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <Alert>{error}</Alert> : null}
      <TextField label={t.auth.email} name="email" type="email" autoComplete="email" required />
      <Button type="submit" className="w-full" disabled={pending}>
        {t.auth.forgotSubmit}
      </Button>
    </form>
  );
}
