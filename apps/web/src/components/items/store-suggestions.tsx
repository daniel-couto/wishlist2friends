'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import type { StoreSuggestion } from '@w2f/contracts';
import { decimalTextToCents } from '@w2f/domain';
import { ReportButton } from '@/components/shared/report-button';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formText } from '@/lib/form';
import { formatDate, formatMoney, t } from '@/i18n';

/**
 * "Outras lojas" (ADR-0038): a collapsed section under an item where the owner and confirmed
 * friends suggest other places to buy it. Each link shows its host in bold and opens only after
 * a leaving-the-app warning. `basePath` is the api prefix of the access path (own list, friend
 * list or share link).
 */
export function StoreSuggestions({
  itemId,
  suggestions,
  basePath,
  viewerIsOwner,
}: {
  itemId: string;
  suggestions: StoreSuggestion[];
  basePath: string;
  viewerIsOwner: boolean;
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [leaving, setLeaving] = useState<StoreSuggestion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [priceError, setPriceError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const s = t.otherStores;

  async function remove(suggestion: StoreSuggestion) {
    if (!window.confirm(s.removeConfirm)) return;
    setError(null);
    try {
      await clientFetch(`${basePath}/store-suggestions/${suggestion.id}`, { method: 'DELETE' });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <details className="rounded-lg border border-border text-sm">
      <summary className="cursor-pointer px-3 py-2 font-medium">
        {suggestions.length > 0 ? s.titleWithCount(suggestions.length) : s.title}
      </summary>
      <div className="space-y-3 border-t border-border px-3 py-3">
        <p className="text-muted">{viewerIsOwner ? s.ownerLead : s.friendLead}</p>
        <p role="note" className="rounded-md bg-background p-2 text-xs leading-relaxed">
          {s.checkYourself}
        </p>
        {suggestions.length === 0 ? (
          <p className="text-muted">{s.empty}</p>
        ) : (
          <ul className="space-y-3" aria-label={s.title}>
            {suggestions.map((x) => (
              <li key={x.id} className="space-y-1">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <strong className="text-base break-all">{x.host}</strong>
                  <span className="font-semibold">
                    {x.priceCents != null ? formatMoney(x.priceCents, 'BRL') : s.noPrice}
                  </span>
                  {x.priceCents != null ? (
                    <span className="text-xs text-muted">({s.typedPrice})</span>
                  ) : null}
                </p>
                <p className="text-xs text-muted">
                  {s.suggestedBy(x.mine ? s.you : x.suggestedByName, formatDate(x.createdAt))}
                </p>
                <div className="flex flex-wrap gap-1">
                  <Button variant="secondary" onClick={() => setLeaving(x)}>
                    {s.open}
                    <span className="sr-only"> {x.host}</span>
                  </Button>
                  {x.canRemove ? (
                    <Button variant="ghost" onClick={() => void remove(x)}>
                      {s.remove}
                    </Button>
                  ) : null}
                </div>
                {x.mine ? null : (
                  <ReportButton
                    path={`${basePath}/store-suggestions/${x.id}/report`}
                    label={s.report}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {error ? (
          <p role="alert" className="text-danger">
            {error}
          </p>
        ) : null}
        {adding ? (
          <form
            aria-label={s.add}
            className="space-y-3 rounded-lg border border-border p-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const priceText = formText(form, 'price').trim();
              const priceCents = priceText ? decimalTextToCents(priceText) : null;
              if (priceText && (priceCents == null || priceCents < 0)) {
                setPriceError(s.invalidPrice);
                return;
              }
              setPriceError(undefined);
              setError(null);
              setPending(true);
              try {
                await clientFetch(`${basePath}/items/${itemId}/store-suggestions`, {
                  method: 'POST',
                  body: { url: formText(form, 'url'), priceCents },
                });
                setAdding(false);
                router.refresh();
              } catch (err) {
                setError(errorMessage(err));
              } finally {
                setPending(false);
              }
            }}
          >
            <TextField
              label={s.url}
              hint={s.urlHint}
              name="url"
              type="url"
              inputMode="url"
              required
              maxLength={2048}
              placeholder="https://"
            />
            <TextField
              label={s.price}
              hint={s.priceHint}
              error={priceError}
              name="price"
              inputMode="decimal"
              autoComplete="off"
            />
            <div className="flex gap-2">
              <Button type="submit" disabled={pending}>
                {s.send}
              </Button>
              <Button variant="ghost" onClick={() => setAdding(false)}>
                {s.cancel}
              </Button>
            </div>
          </form>
        ) : (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            {s.add}
          </Button>
        )}
      </div>
      {leaving ? <LeaveAppDialog suggestion={leaving} onClose={() => setLeaving(null)} /> : null}
    </details>
  );
}

/** Warns before opening a link someone suggested: where it goes, who sent it, what to check. */
function LeaveAppDialog({
  suggestion,
  onClose,
}: {
  suggestion: StoreSuggestion;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const e = t.otherStores.exit;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-border bg-background p-0 text-foreground backdrop:bg-black/50"
    >
      <div className="space-y-4 p-5">
        <h2 id={titleId} className="text-lg font-semibold">
          {e.title}
        </h2>
        <div className="space-y-1">
          <p className="text-sm">{e.destination}</p>
          <p className="text-xl font-bold break-all">{suggestion.host}</p>
          <p className="text-xs break-all text-muted">{suggestion.url}</p>
        </div>
        <p className="text-sm">
          {e.who(suggestion.mine ? t.otherStores.you : suggestion.suggestedByName)}
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {e.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => ref.current?.close()}>
            {e.stay}
          </Button>
          <a
            href={suggestion.url}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            referrerPolicy="no-referrer"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:opacity-90"
            onClick={() => ref.current?.close()}
          >
            {e.go}
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        </div>
      </div>
    </dialog>
  );
}
