'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { MyPaymentDetails } from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { ApiError } from '@/lib/api-error';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formText } from '@/lib/form';
import { t } from '@/i18n';

const RETURN_TO = '/conta/pix';

export function PaymentDetailsForm({ current }: { current: MyPaymentDetails }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const d = current.details;

  async function reauthenticate() {
    try {
      await clientFetch('/api/auth/sign-out', { method: 'POST', body: {} });
    } finally {
      router.push(`/entrar?next=${encodeURIComponent(RETURN_TO)}`);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t.pix.reauthHelp(current.reauthWindowMinutes)}</p>
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {error ? (
        <Alert>
          {error}
          {needsReauth ? (
            <span className="mt-2 block">
              <Button variant="secondary" onClick={reauthenticate}>
                {t.pix.reauth}
              </Button>
            </span>
          ) : null}
        </Alert>
      ) : null}
      <form
        className="space-y-4"
        aria-label={t.pix.title}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          setPending(true);
          setError(null);
          setNotice(null);
          setNeedsReauth(false);
          try {
            await clientFetch('/v1/me/payment-details', {
              method: 'PUT',
              body: {
                keyType: formText(form, 'keyType'),
                key: formText(form, 'key'),
                beneficiaryName: formText(form, 'beneficiaryName'),
                city: formText(form, 'city'),
              },
            });
            setNotice(t.pix.saved);
            router.refresh();
          } catch (err) {
            setNeedsReauth(err instanceof ApiError && err.type === 'reauth_required');
            setError(errorMessage(err));
          } finally {
            setPending(false);
          }
        }}
      >
        <SelectField
          label={t.pix.keyType}
          hint={t.pix.keyTypeHint}
          name="keyType"
          defaultValue={
            d && t.pix.acceptedKeyTypes.some((k) => k === d.keyType) ? d.keyType : 'random'
          }
          options={t.pix.acceptedKeyTypes.map((value) => ({
            value,
            label: t.pix.keyTypes[value] ?? value,
          }))}
        />
        <TextField
          label={t.pix.key}
          name="key"
          required
          maxLength={120}
          defaultValue={d && t.pix.acceptedKeyTypes.some((k) => k === d.keyType) ? d.key : ''}
        />
        <TextField
          label={t.pix.beneficiaryName}
          name="beneficiaryName"
          required
          maxLength={60}
          autoComplete="name"
          defaultValue={d?.beneficiaryName ?? ''}
        />
        <TextField
          label={t.pix.city}
          name="city"
          required
          maxLength={60}
          autoComplete="address-level2"
          defaultValue={d?.city ?? ''}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {t.pix.save}
          </Button>
          {d ? (
            <Button
              variant="danger"
              disabled={pending}
              onClick={async () => {
                if (!window.confirm(t.pix.removeConfirm)) return;
                try {
                  await clientFetch('/v1/me/payment-details', { method: 'DELETE' });
                  setNotice(t.pix.removed);
                  router.refresh();
                } catch (err) {
                  setError(errorMessage(err));
                }
              }}
            >
              {t.pix.remove}
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
