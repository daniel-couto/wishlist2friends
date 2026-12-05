'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

export function ResetPasswordForm({ token }: { token: string | null }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(token ? null : t.auth.resetInvalid);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await clientFetch('/api/auth/reset-password', {
        method: 'POST',
        body: { newPassword: form.get('password'), token },
      });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <Alert tone="success">
        {t.auth.resetDone}{' '}
        <Link href="/entrar" className="font-semibold underline">
          {t.auth.signInTitle}
        </Link>
      </Alert>
    );
  }
  if (!token) {
    return (
      <Alert>
        {t.auth.resetInvalid}{' '}
        <Link href="/esqueci-senha" className="font-semibold underline">
          {t.auth.forgot}
        </Link>
      </Alert>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <Alert>{error}</Alert> : null}
      <TextField
        label={t.auth.newPassword}
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        maxLength={128}
        hint={t.auth.passwordHint}
      />
      <Button type="submit" className="w-full" disabled={pending}>
        {t.auth.resetSubmit}
      </Button>
    </form>
  );
}
