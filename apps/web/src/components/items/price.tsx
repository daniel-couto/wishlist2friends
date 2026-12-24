import { formatDate, formatMoney, t } from '@/i18n';

export function Price({
  cents,
  currency,
  source,
  capturedAt,
  viewerIsOwner = true,
}: {
  cents: number | null;
  currency: string | null;
  source: string | null;
  capturedAt: string | null;
  /** Who typed a manual price: the viewer, or the person whose list this is. */
  viewerIsOwner?: boolean;
}) {
  if (cents == null || !currency) return null;
  // Prices change: always say when (and from where) we saw this one (prompt §5.3).
  const detail =
    source === 'manual'
      ? viewerIsOwner
        ? t.item.manualPrice
        : t.item.manualPriceOfOwner
      : capturedAt
        ? t.item.priceAsOf(formatDate(capturedAt))
        : null;
  return (
    <p>
      <span className="font-semibold">{formatMoney(cents, currency)}</span>
      {detail ? <span className="ml-2 text-xs text-muted">({detail})</span> : null}
    </p>
  );
}
