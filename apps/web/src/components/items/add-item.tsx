'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { ProductPreview, ProductSuggestion } from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { linkIn } from '@/lib/product-input';
import { t } from '@/i18n';
import { emptyDraft, ItemForm, type ItemDraft } from './item-form';
import { ProductSearchField } from './product-search-field';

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

/** The form replaces the search field: move the focus along with it (stable ref, runs once). */
const focusOnMount = (heading: HTMLElement | null) => heading?.focus();

/** What the form is about: a product from a store page, or the user's own words. */
type Kind = 'product' | 'personal';

export function AddItem({ wishlistId }: { wishlistId: string }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [kind, setKind] = useState<Kind>('product');
  const [draft, setDraft] = useState<ItemDraft | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [match, setMatch] = useState<ProductPreview['catalogMatch']>(null);
  const [confirmed, setConfirmed] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);

  const link = linkIn(text);

  const extract = (url: string) =>
    clientFetch<ProductPreview>('/v1/extract', { method: 'POST', body: { url } });

  function openForm(next: { kind: Kind; draft: ItemDraft; image?: string | null }) {
    setKind(next.kind);
    setDraft(next.draft);
    setPreviewImage(next.image ?? null);
    setMatch(null);
    setConfirmed(null);
    setError(null);
    setNotice(null);
  }

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!link || fetching) return;
    setFetching(true);
    setError(null);
    try {
      const preview = await extract(link);
      openForm({
        kind: 'product',
        draft: draftFromPreview(preview),
        image: preview.imageProxyUrl,
      });
      setMatch(preview.catalogMatch);
    } catch (err) {
      // Extraction is best-effort: fall back to a manual form that keeps the link.
      openForm({ kind: 'product', draft: { ...emptyDraft, url: link } });
      setError(errorMessage(err));
    } finally {
      setFetching(false);
    }
  }

  /** Reads the store page again, so the price is from now and not from when it was added. */
  async function pick(suggestion: ProductSuggestion) {
    if (fetching) return;
    setFetching(true);
    // The catalog's own link and name: the item joins that product, whatever the page says today.
    const known = { title: suggestion.title, url: suggestion.url };
    try {
      const preview = await extract(suggestion.url);
      openForm({
        kind: 'product',
        draft: { ...draftFromPreview(preview), ...known },
        image: preview.imageProxyUrl ?? suggestion.imageProxyUrl,
      });
    } catch {
      openForm({
        kind: 'product',
        draft: { ...emptyDraft, ...known, brand: suggestion.brand, imageUrl: suggestion.imageUrl },
        image: suggestion.imageProxyUrl,
      });
      setNotice(t.item.pickedNoPrice);
    } finally {
      setFetching(false);
    }
  }

  function close() {
    setDraft(null);
    setError(null);
    setNotice(null);
  }

  if (!draft) {
    return (
      <form onSubmit={lookup} className="space-y-3" aria-busy={fetching}>
        <ProductSearchField value={text} onChange={setText} onPick={(s) => void pick(s)} />
        <div className="flex flex-wrap gap-2">
          {link || fetching ? (
            <Button type="submit" disabled={fetching}>
              {fetching ? t.item.fetching : t.item.fetch}
            </Button>
          ) : null}
          <Button
            variant="secondary"
            disabled={fetching}
            onClick={() =>
              openForm({
                kind: 'personal',
                draft: { ...emptyDraft, title: link ? '' : text.trim().slice(0, 200) },
              })
            }
          >
            {t.item.personal}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      {error ? <Alert>{error}</Alert> : null}
      {notice ? <Alert tone="info">{notice}</Alert> : null}
      <div className="space-y-3 rounded-xl border border-border p-4">
        <h3 ref={focusOnMount} tabIndex={-1} className="font-semibold outline-none">
          {kind === 'personal' ? t.item.personalTitle : t.item.previewTitle}
        </h3>
        {kind === 'personal' ? (
          <p className="text-sm text-muted">{t.item.personalHelp}</p>
        ) : draft.title ? (
          <p className="text-sm text-muted">{t.item.previewHelp}</p>
        ) : null}
        {previewImage ? (
          <img src={previewImage} alt="" className="h-32 w-32 rounded-lg object-contain" />
        ) : null}
        {match?.needsConfirmation ? (
          <fieldset className="space-y-2 rounded-lg border border-border p-3">
            <legend className="px-1 text-sm font-semibold">{t.catalog.suggestionTitle}</legend>
            <div className="flex items-center gap-3">
              {match.imageProxyUrl ? (
                <img src={match.imageProxyUrl} alt="" className="size-14 rounded object-contain" />
              ) : null}
              <p className="text-sm">{match.title}</p>
            </div>
            <p className="text-sm">{t.catalog.suggestionQuestion}</p>
            <div className="flex flex-wrap gap-4">
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="same-product"
                  className="size-5 accent-accent"
                  checked={confirmed === true}
                  onChange={() => setConfirmed(true)}
                />
                {t.catalog.yes}
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="same-product"
                  className="size-5 accent-accent"
                  checked={confirmed === false}
                  onChange={() => setConfirmed(false)}
                />
                {t.catalog.no}
              </label>
            </div>
          </fieldset>
        ) : match ? (
          <p className="text-sm text-muted">{t.catalog.known}</p>
        ) : null}
        <ItemForm
          initial={draft}
          submitLabel={t.item.add}
          onCancel={close}
          onSubmit={async (request) => {
            try {
              await clientFetch(`/v1/wishlists/${wishlistId}/items`, {
                method: 'POST',
                body: {
                  ...request,
                  ...(confirmed && match ? { confirmedProductId: match.productId } : {}),
                },
              });
            } catch (err) {
              throw new Error(errorMessage(err));
            }
            close();
            setText('');
            router.refresh();
          }}
        />
      </div>
    </div>
  );
}
