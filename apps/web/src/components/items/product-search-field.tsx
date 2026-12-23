'use client';

import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import type { ProductSearchResult, ProductSuggestion } from '@w2f/contracts';
import { TextField } from '@/components/ui/field';
import { clientFetch } from '@/lib/client-api';
import { linkIn } from '@/lib/product-input';
import { t } from '@/i18n';

const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;

/**
 * One field for a product name or a store link (ADR-0041). While a name is typed, it lists
 * products of the shared catalog, following the ARIA combobox pattern (arrows, Enter, Esc).
 */
export function ProductSearchField({
  value,
  onChange,
  onPick,
}: {
  value: string;
  onChange: (text: string) => void;
  onPick: (suggestion: ProductSuggestion) => void;
}) {
  const listId = useId();
  const [found, setFound] = useState<{ query: string; items: ProductSuggestion[] } | null>(null);
  const [active, setActive] = useState(-1);
  const [dismissed, setDismissed] = useState(false);

  const query = value.trim();
  const searchable = query.length >= MIN_CHARS && !linkIn(query);

  useEffect(() => {
    if (!searchable) return;
    let stale = false;
    const timer = setTimeout(() => {
      clientFetch<ProductSearchResult>('/v1/products/search', { method: 'POST', body: { query } })
        .then(({ items }) => {
          if (stale) return;
          setFound({ query, items });
          setActive(-1);
        })
        // Suggestions are a shortcut: without them, the link and the description still work.
        .catch(() => {
          if (!stale) setFound(null);
        });
    }, DEBOUNCE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, searchable]);

  const items = searchable && !dismissed ? (found?.items ?? []) : [];
  const open = items.length > 0;
  const nothingFound = searchable && found?.query === query && found.items.length === 0;

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!open) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i < 0 && step < 0 ? items.length - 1 : (i + step) % items.length));
    } else if (event.key === 'Enter' && items[active]) {
      event.preventDefault();
      onPick(items[active]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setDismissed(true);
    }
  }

  return (
    <div className="space-y-2">
      <TextField
        label={t.item.searchLabel}
        hint={t.item.searchHint}
        name="product"
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        required
        maxLength={2048}
        placeholder={t.item.searchPlaceholder}
        value={value}
        onChange={(e) => {
          setDismissed(false);
          setActive(-1);
          onChange(e.target.value);
        }}
        onKeyDown={onKeyDown}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={t.item.suggestionsLabel}
        hidden={!open}
        className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
      >
        {items.map((s, i) => (
          <li
            key={s.productId}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // Keeps the focus in the field, where the keyboard handling lives.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(s)}
            className={`flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-background ${i === active ? 'bg-background outline-2 -outline-offset-2 outline-accent' : ''}`}
          >
            {s.imageProxyUrl ? (
              <img
                src={s.imageProxyUrl}
                alt=""
                className="size-12 shrink-0 rounded object-contain"
              />
            ) : (
              <span aria-hidden="true" className="size-12 shrink-0 rounded bg-background" />
            )}
            <span className="min-w-0">
              <span className="block text-sm font-medium break-words">{s.title}</span>
              <span className="block text-sm text-muted">
                {[s.brand, s.storeDomain].filter(Boolean).join(' · ')}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p role="status" className="text-sm">
        {open ? t.item.suggestionsFound(items.length) : nothingFound ? t.item.nothingFound : ''}
      </p>
    </div>
  );
}
