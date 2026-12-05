'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { ProductPreview } from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';
import { emptyDraft, ItemForm, type ItemDraft } from './item-form';

function draftFromPreview(p: ProductPreview): ItemDraft {
  return {
    ...emptyDraft,
    title: p.title?.value ?? '',
    url: p.url,
    imageUrl: p.imageUrl?.value ?? null,
    priceCents: p.priceCents?.value ?? null,
    currency: p.currency?.value ?? 'BRL',
    brand: p.brand?.value ?? null,
    gtin: p.gtin?.value ?? null,
    mpn: p.mpn?.value ?? null,
    sku: p.sku?.value ?? null,
    priceSource: p.priceCents?.source ?? null,
  };
}

export function AddItem({ wishlistId }: { wishlistId: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState<ItemDraft | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState('');
  const [fetching, setFetching] = useState(false);
  // Bumping the key remounts the form so defaultValues refresh for a new preview.
  const [formKey, setFormKey] = useState(0);

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFetching(true);
    setError(null);
    try {
      const preview = await clientFetch<ProductPreview>('/v1/extract', {
        method: 'POST',
        body: { url },
      });
      setDraft(draftFromPreview(preview));
      setPreviewImage(preview.imageProxyUrl);
      setFormKey((k) => k + 1);
    } catch (err) {
      setError(errorMessage(err));
      // Extraction is best-effort: fall back to a manual form that keeps the link.
      setDraft({ ...emptyDraft, url: /^https?:\/\//i.test(url) ? url : null });
      setPreviewImage(null);
      setFormKey((k) => k + 1);
    } finally {
      setFetching(false);
    }
  }

  function reset() {
    setDraft(null);
    setPreviewImage(null);
    setUrl('');
    setError(null);
  }

  return (
    <div className="space-y-4">
      <form onSubmit={lookup} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          <TextField
            label={t.item.urlLabel}
            name="url"
            type="url"
            inputMode="url"
            required
            maxLength={2048}
            placeholder={t.item.urlPlaceholder}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={fetching} aria-busy={fetching}>
          {fetching ? t.item.fetching : t.item.fetch}
        </Button>
      </form>
      {!draft ? (
        <Button
          variant="ghost"
          onClick={() => {
            setDraft(emptyDraft);
            setFormKey((k) => k + 1);
          }}
        >
          {t.item.manual}
        </Button>
      ) : null}
      {error ? <Alert>{error}</Alert> : null}
      {draft ? (
        <div className="space-y-3 rounded-xl border border-border p-4">
          <h3 className="font-semibold">{t.item.previewTitle}</h3>
          {draft.title ? <p className="text-sm text-muted">{t.item.previewHelp}</p> : null}
          {previewImage ? (
            <img src={previewImage} alt="" className="h-32 w-32 rounded-lg object-contain" />
          ) : null}
          <ItemForm
            key={formKey}
            initial={draft}
            submitLabel={t.item.add}
            onCancel={reset}
            onSubmit={async (request) => {
              try {
                await clientFetch(`/v1/wishlists/${wishlistId}/items`, {
                  method: 'POST',
                  body: request,
                });
              } catch (err) {
                throw new Error(errorMessage(err));
              }
              reset();
              router.refresh();
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
