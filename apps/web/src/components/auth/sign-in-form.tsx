'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { ApiError } from '@/lib/api-error';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';
import { GoogleButton } from './google-button';

export function SignInForm({
  next,
  googleEnabled,
  googleError,
}: {
  next: string;
  googleEnabled: boolean;
  /** Error code Better Auth appends when Google sign-in fails (?error=...). */
  googleError?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Derived from the URL, not copied into state: this route stays mounted in <Activity> after
  // navigation (cacheComponents), so a copy would show a stale error on the next visit.
  // Any action on the page (sign in, resend) answers the Google error, so it is hidden from then on.
  const [googleErrorDismissed, setGoogleErrorDismissed] = useState(false);
  const shownError =
    error ?? (googleError && !googleErrorDismissed ? googleErrorMessage(googleError) : null);

  const [unverified, setUnverified] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // The route stays alive in <Activity> after navigation (cacheComponents): reset one-shot state
  // when it is hidden, so the next visit starts clean.
  useLayoutEffect(
    () => () => {
      setError(null);
      setNotice(null);
      setUnverified(false);
      setGoogleErrorDismissed(false);
    },
    [],
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    setNotice(null);
    setGoogleErrorDismissed(true);
    try {
      await clientFetch('/api/auth/sign-in/email', {
        method: 'POST',
        body: { email: form.get('email'), password: form.get('password') },
      });
      router.push(next as '/listas');
      router.refresh();
    } catch (err) {
      setUnverified(err instanceof ApiError && err.type === 'EMAIL_NOT_VERIFIED');
      setError(errorMessage(err));
      setPending(false);
    }
  }

  async function resend() {
    try {
      await clientFetch('/api/auth/send-verification-email', {
        method: 'POST',
        body: { email, callbackURL: next },
      });
      setNotice(t.auth.verificationSent);
      setError(null);
      setGoogleErrorDismissed(true);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="space-y-5">
      {shownError ? <Alert>{shownError}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {unverified ? (
        <Button variant="secondary" onClick={resend}>
          {t.auth.resendVerification}
        </Button>
      ) : null}
      <form onSubmit={onSubmit} className="space-y-4" noValidate={false}>
        <TextField
          label={t.auth.email}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label={t.auth.password}
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        <Button type="submit" className="w-full" disabled={pending}>
          {t.auth.signInSubmit}
        </Button>
      </form>
      <p className="text-sm">
        <Link href="/esqueci-senha" className="underline">
          {t.auth.forgot}
        </Link>
      </p>
      {googleEnabled ? (
        <>
          <p className="text-center text-sm text-muted">{t.auth.or}</p>
          <GoogleButton next={next} onError={setError} />
          <p className="text-sm text-muted">
            {t.auth.googleNotice.before}
            <Link href="/termos" className="underline">
              {t.legal.signUpNotice.terms}
            </Link>
            {t.legal.signUpNotice.middle}
            <Link href="/privacidade" className="underline">
              {t.legal.signUpNotice.privacy}
            </Link>
            {t.legal.signUpNotice.after}
          </p>
        </>
      ) : null}
      <p className="text-sm">
        {t.auth.noAccount}{' '}
        <Link href="/criar-conta" className="font-semibold underline">
          {t.auth.signUpTitle}
        </Link>
      </p>
    </div>
  );
}

/** Better Auth's OAuth error codes (oauth2/errors) mapped to what the person can do next. */
export function googleErrorMessage(code: string): string {
  switch (code) {
    case 'account_not_linked':
      return t.auth.googleErrors.accountNotLinked;
    case 'access_denied':
      return t.auth.googleErrors.cancelled;
    case 'email_not_verified':
      return t.auth.googleErrors.emailNotVerified;
    default:
      return t.auth.googleErrors.generic;
  }
}
