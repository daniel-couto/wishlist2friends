'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { Wishlist } from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextAreaField, TextField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formText } from '@/lib/form';
import { t } from '@/i18n';

export function CreateListForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const description = formText(form, 'description').trim();
    setPending(true);
    setError(null);
    try {
      const list = await clientFetch<Wishlist>('/v1/wishlists', {
        method: 'POST',
        body: { title: form.get('title'), ...(description ? { description } : {}) },
      });
      router.push(`/listas/${list.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <Alert>{error}</Alert> : null}
      <TextField
        label={t.lists.titleLabel}
        name="title"
        required
        maxLength={100}
        placeholder={t.lists.titlePlaceholder}
      />
      <TextAreaField label={t.lists.descriptionLabel} name="description" maxLength={500} />
      <Button type="submit" disabled={pending}>
        {t.lists.create}
      </Button>
    </form>
  );
}
