'use client';

import Link from 'next/link';
import { useLayoutEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formText } from '@/lib/form';
import { t } from '@/i18n';
import { GoogleButton } from './google-button';

export function SignUpForm({ googleEnabled, next }: { googleEnabled: boolean; next: string }) {
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // cacheComponents keeps this route alive in <Activity> after navigation (Next docs:
  // app/guides/preserving-ui-state.md). Reset the one-shot result before the route is hidden, so
  // coming back shows the form again instead of the old "sent" message.
  useLayoutEffect(
    () => () => {
      setSentTo(null);
      setError(null);
    },
    [],
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = formText(form, 'email');
    setPending(true);
    setError(null);
    try {
      await clientFetch('/api/auth/sign-up/email', {
        method: 'POST',
        body: {
          name: form.get('name'),
          email,
          password: form.get('password'),
          callbackURL: next,
        },
      });
      setSentTo(email);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  if (sentTo) {
    return (
      <Alert tone="success">
        <strong className="block">{t.auth.checkEmailTitle}</strong>
        {t.auth.checkEmailBody(sentTo)}
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      {error ? <Alert>{error}</Alert> : null}
      <form onSubmit={onSubmit} className="space-y-4">
        <TextField label={t.auth.name} name="name" autoComplete="name" required maxLength={100} />
        <TextField label={t.auth.email} name="email" type="email" autoComplete="email" required />
        <TextField
          label={t.auth.password}
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={128}
          hint={t.auth.passwordHint}
        />
        <p className="text-sm text-muted">
          {t.legal.signUpNotice.before}
          <Link href="/termos" className="underline">
            {t.legal.signUpNotice.terms}
          </Link>
          {t.legal.signUpNotice.middle}
          <Link href="/privacidade" className="underline">
            {t.legal.signUpNotice.privacy}
          </Link>
          {t.legal.signUpNotice.after}
        </p>
        <Button type="submit" className="w-full" disabled={pending}>
          {t.auth.signUpSubmit}
        </Button>
      </form>
      {googleEnabled ? (
        <>
          <p className="text-center text-sm text-muted">{t.auth.or}</p>
          <GoogleButton next={next} onError={setError} />
        </>
      ) : null}
      <p className="text-sm">
        {t.auth.haveAccount}{' '}
        <Link href={`/entrar?next=${encodeURIComponent(next)}`} className="font-semibold underline">
          {t.auth.signInTitle}
        </Link>
      </p>
    </div>
  );
}
