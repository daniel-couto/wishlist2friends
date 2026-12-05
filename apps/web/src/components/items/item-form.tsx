'use client';

import { useState, type FormEvent } from 'react';
import { decimalTextToCents } from '@w2f/domain';
import type { AddItemRequest, ExtractionSource, Priority } from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SelectField, TextAreaField, TextField } from '@/components/ui/field';
import { formText } from '@/lib/form';
import { t } from '@/i18n';

export interface ItemDraft {
  title: string;
  url: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  currency: string | null;
  brand: string | null;
  gtin: string | null;
  mpn: string | null;
  sku: string | null;
  priority: Priority;
  desiredQuantity: number;
  note: string | null;
  /** Where the price came from when it was not typed by the user. */
  priceSource: ExtractionSource | null;
  priceAlertBelowCents: number | null;
}

export const emptyDraft: ItemDraft = {
  title: '',
  url: null,
  imageUrl: null,
  priceCents: null,
  currency: 'BRL',
  brand: null,
  gtin: null,
  mpn: null,
  sku: null,
  priority: 'medium',
  desiredQuantity: 1,
  note: null,
  priceSource: null,
  priceAlertBelowCents: null,
};

function centsToText(cents: number | null): string {
  if (cents == null) return '';
  return (cents / 100).toFixed(2).replace('.', ',');
}

const orNull = (v: FormDataEntryValue | null) => {
  const s = typeof v === 'string' ? v.trim() : '';
  return s === '' ? null : s;
};

/**
 * Shared by "add" (after a preview or blank) and "edit". The user always has the last word on
 * every field (prompt §5.1). A changed price is recorded as "manual".
 */
export function ItemForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: ItemDraft;
  submitLabel: string;
  onSubmit: (request: AddItemRequest) => Promise<void>;
  onCancel?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [priceError, setPriceError] = useState<string | undefined>();
  const [alertError, setAlertError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const priceText = orNull(form.get('price'));
    const priceCents = priceText ? decimalTextToCents(priceText) : null;
    if (priceText && (priceCents == null || priceCents < 0)) {
      setPriceError(t.item.priceFormat);
      return;
    }
    setPriceError(undefined);
    const alertText = orNull(form.get('priceAlert'));
    const alertCents = alertText ? decimalTextToCents(alertText) : null;
    if (alertText && (alertCents == null || alertCents <= 0)) {
      setAlertError(t.item.priceFormat);
      return;
    }
    setAlertError(undefined);
    const priceChanged = priceCents !== initial.priceCents;
    const request: AddItemRequest = {
      title: formText(form, 'title').trim(),
      url: orNull(form.get('url')),
      imageUrl: orNull(form.get('imageUrl')),
      priceCents,
      currency: priceCents == null ? null : (orNull(form.get('currency')) ?? 'BRL'),
      brand: orNull(form.get('brand')),
      gtin: initial.gtin,
      mpn: initial.mpn,
      sku: initial.sku,
      priority: formText(form, 'priority') as Priority,
      desiredQuantity: Number(form.get('desiredQuantity')),
      note: orNull(form.get('note')),
      priceAlertBelowCents: alertCents,
      ...(priceCents == null
        ? {}
        : { priceSource: priceChanged || !initial.priceSource ? 'manual' : initial.priceSource }),
    };
    setPending(true);
    setError(null);
    try {
      await onSubmit(request);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.generic);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handle} className="space-y-4">
      {error ? <Alert>{error}</Alert> : null}
      <TextField
        label={t.item.title}
        name="title"
        required
        maxLength={200}
        defaultValue={initial.title}
      />
      <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
        <TextField
          label={t.item.price}
          name="price"
          inputMode="decimal"
          defaultValue={centsToText(initial.priceCents)}
          error={priceError}
        />
        <TextField
          label={t.item.currency}
          name="currency"
          maxLength={3}
          pattern="[A-Z]{3}"
          defaultValue={initial.currency ?? 'BRL'}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label={t.item.priority}
          name="priority"
          defaultValue={initial.priority}
          options={(['high', 'medium', 'low'] as const).map((p) => ({
            value: p,
            label: t.item.priorities[p],
          }))}
        />
        <TextField
          label={t.item.quantity}
          name="desiredQuantity"
          type="number"
          min={1}
          max={99}
          required
          defaultValue={initial.desiredQuantity}
        />
      </div>
      <TextAreaField
        label={t.item.note}
        name="note"
        maxLength={500}
        defaultValue={initial.note ?? ''}
      />
      <TextField
        label={t.item.priceAlert}
        name="priceAlert"
        inputMode="decimal"
        hint={t.item.priceAlertHint}
        error={alertError}
        defaultValue={centsToText(initial.priceAlertBelowCents)}
      />
      <details className="rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-sm font-medium">Mais detalhes</summary>
        <div className="mt-3 space-y-4">
          <TextField
            label={t.item.storeUrl}
            name="url"
            type="url"
            maxLength={2048}
            defaultValue={initial.url ?? ''}
          />
          <TextField
            label={t.item.image}
            name="imageUrl"
            type="url"
            maxLength={2048}
            defaultValue={initial.imageUrl ?? ''}
          />
          <TextField
            label={t.item.brand}
            name="brand"
            maxLength={100}
            defaultValue={initial.brand ?? ''}
          />
        </div>
      </details>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel}>
            {t.item.cancel}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
