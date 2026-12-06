'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { decimalTextToCents } from '@w2f/domain';
import { Button } from '@/components/ui/button';
import { CheckboxField, TextField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formText } from '@/lib/form';
import { t } from '@/i18n';
import { SafetyBriefingDialog } from './safety-briefing-dialog';

/** Opens the contributor briefing; the Pix key shows after it is accepted (ADR-0034). */
export function OpenSafetyBriefing() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{t.pool.openBriefing}</Button>
      {open ? (
        <SafetyBriefingDialog
          role="contributor"
          onAccepted={() => router.refresh()}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

export function CopyPixCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-1">
      <Button
        variant="secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(code);
          setCopied(true);
        }}
      >
        {t.pool.copyCode}
      </Button>
      <p role="status" className="text-sm text-success">
        {copied ? t.pool.codeCopied : ''}
      </p>
    </div>
  );
}

export function DeclareContribution({ path }: { path: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  if (!open) {
    return (
      <div className="space-y-1">
        <Button variant="secondary" onClick={() => setOpen(true)}>
          {t.pool.declareTitle}
        </Button>
        {done ? (
          <p role="status" className="text-sm text-success">
            {t.pool.declared}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form
      className="space-y-3"
      aria-label={t.pool.declareTitle}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const amountCents = decimalTextToCents(formText(form, 'amount'));
        if (amountCents == null || amountCents <= 0) {
          setError(t.pool.invalidAmount);
          return;
        }
        setPending(true);
        setError(null);
        try {
          await clientFetch(path, {
            method: 'POST',
            body: {
              amountCents,
              message: formText(form, 'message') || null,
              anonymous: form.get('anonymous') === 'on',
            },
          });
          setOpen(false);
          setDone(true);
          router.refresh();
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setPending(false);
        }
      }}
    >
      <TextField
        label={t.pool.amount}
        name="amount"
        inputMode="decimal"
        required
        error={error ?? undefined}
      />
      <TextField label={t.pool.message} name="message" maxLength={280} />
      <CheckboxField label={t.pool.anonymousLabel} hint={t.pool.anonymousHint} name="anonymous" />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {t.pool.declare}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t.report.cancel}
        </Button>
      </div>
    </form>
  );
}

export function WithdrawContribution({ path }: { path: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button
        variant="ghost"
        onClick={async () => {
          try {
            await clientFetch(path, { method: 'DELETE' });
            router.refresh();
          } catch (err) {
            setError(errorMessage(err));
          }
        }}
      >
        {t.pool.withdraw}
      </Button>
      {error ? (
        <span role="alert" className="text-danger">
          {error}
        </span>
      ) : null}
    </>
  );
}
