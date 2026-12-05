'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { Visibility, Wishlist } from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField, SelectField, TextAreaField, TextField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formText } from '@/lib/form';
import { t } from '@/i18n';

export function ListSettings({ list, publicBaseUrl }: { list: Wishlist; publicBaseUrl: string }) {
  const router = useRouter();
  const [visibility, setVisibility] = useState<Visibility>(list.visibility);
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const shareUrl = list.shareToken ? `${publicBaseUrl}/l/${list.shareToken}` : null;

  async function run(action: () => Promise<unknown>, success?: string) {
    setPending(true);
    setMessage(null);
    try {
      await action();
      if (success) setMessage({ tone: 'success', text: success });
      router.refresh();
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) });
    } finally {
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const description = formText(form, 'description').trim();
    void run(
      () =>
        clientFetch(`/v1/wishlists/${list.id}`, {
          method: 'PATCH',
          body: {
            title: form.get('title'),
            description: description === '' ? null : description,
            visibility,
            allowIndexing: form.get('allowIndexing') === 'on',
            revealReservationsToOwner: form.get('reveal') === 'on',
          },
        }),
      t.list.saved,
    );
  }

  return (
    <div className="space-y-5">
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      <form onSubmit={onSubmit} className="space-y-4">
        <TextField
          label={t.lists.titleLabel}
          name="title"
          required
          maxLength={100}
          defaultValue={list.title}
        />
        <TextAreaField
          label={t.lists.descriptionLabel}
          name="description"
          maxLength={500}
          defaultValue={list.description ?? ''}
        />
        <SelectField
          label={t.list.visibilityLabel}
          name="visibility"
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as Visibility)}
          hint={t.lists.visibilityHelp[visibility]}
          options={(['private', 'link', 'friends'] as const).map((v) => ({
            value: v,
            label: t.lists.visibility[v],
          }))}
        />
        {visibility === 'link' ? (
          <CheckboxField
            label={t.list.allowIndexing}
            name="allowIndexing"
            defaultChecked={list.allowIndexing}
          />
        ) : null}
        <CheckboxField
          label={t.list.reveal}
          hint={t.list.revealHelp}
          name="reveal"
          defaultChecked={list.revealReservationsToOwner}
        />
        <Button type="submit" disabled={pending}>
          {t.list.save}
        </Button>
      </form>

      {shareUrl && list.visibility === 'link' ? (
        <div className="space-y-2 rounded-lg border border-border p-4">
          <TextField
            label={t.list.shareLink}
            readOnly
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => run(() => navigator.clipboard.writeText(shareUrl), t.list.copied)}
            >
              {t.list.copy}
            </Button>
            <a
              href={`/l/${list.shareToken}`}
              className="inline-flex min-h-11 items-center px-3 text-sm underline"
            >
              {t.list.viewPublic}
            </a>
            <Button
              variant="ghost"
              disabled={pending}
              onClick={() => {
                if (window.confirm(t.list.rotateConfirm)) {
                  void run(() =>
                    clientFetch(`/v1/wishlists/${list.id}/share-link`, { method: 'POST' }),
                  );
                }
              }}
            >
              {t.list.rotate}
            </Button>
          </div>
        </div>
      ) : null}

      <Button
        variant="danger"
        disabled={pending}
        onClick={async () => {
          if (!window.confirm(t.list.deleteConfirm)) return;
          try {
            await clientFetch(`/v1/wishlists/${list.id}`, { method: 'DELETE' });
            router.push('/listas');
            router.refresh();
          } catch (err) {
            setMessage({ tone: 'error', text: errorMessage(err) });
          }
        }}
      >
        {t.list.delete}
      </Button>
    </div>
  );
}
