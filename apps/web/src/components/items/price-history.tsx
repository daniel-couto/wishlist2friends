'use client';

import { useId, useState } from 'react';
import type { PriceHistory as PriceHistoryDto } from '@w2f/contracts';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formatDate, formatMoney, t } from '@/i18n';

const W = 320;
const H = 96;
const PAD = 6;

/**
 * Step chart of price changes. Decorative for screen readers: the same facts are given as text
 * (lowest, highest, last), which is what a chart reader needs anyway.
 */
function Chart({ points, now }: { points: PriceHistoryDto['points']; now: number }) {
  const xs = points.map((p) => new Date(p.capturedAt).getTime());
  const x0 = Math.min(...xs);
  const x1 = Math.max(now, x0 + 1);
  const ys = points.map((p) => p.priceCents);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const sx = (x: number) => PAD + ((x - x0) / (x1 - x0)) * (W - 2 * PAD);
  const sy = (y: number) => (hi === lo ? H / 2 : PAD + ((hi - y) / (hi - lo)) * (H - 2 * PAD));
  let d = '';
  points.forEach((p, i) => {
    const x = sx(xs[i]!);
    const y = sy(p.priceCents);
    d += i === 0 ? `M${x},${y}` : `H${x}V${y}`;
  });
  d += `H${sx(now)}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-24 w-full max-w-sm text-accent" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function PriceHistory({ offerId }: { offerId: string }) {
  const regionId = useId();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<PriceHistoryDto | null>(null);
  const [fetchedAt, setFetchedAt] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !data) {
      try {
        setData(await clientFetch<PriceHistoryDto>(`/v1/offers/${offerId}/price-history`));
        setFetchedAt(Date.now());
      } catch (err) {
        setError(errorMessage(err));
      }
    }
  }

  const points = data?.points ?? [];
  const fmt = (cents: number) => formatMoney(cents, points[0]?.currency ?? 'BRL');
  return (
    <div className="text-sm">
      <button
        type="button"
        className="min-h-11 underline"
        aria-expanded={open}
        aria-controls={regionId}
        onClick={toggle}
      >
        {open ? t.catalog.historyHide : t.catalog.historyShow}
      </button>
      <div id={regionId} hidden={!open} className="space-y-1">
        <p className="font-medium">{t.catalog.historyTitle}</p>
        {error ? (
          <p role="alert" className="text-danger">
            {error}
          </p>
        ) : null}
        {data && points.length < 2 ? <p className="text-muted">{t.catalog.historyEmpty}</p> : null}
        {points.length >= 2 ? (
          <>
            <Chart points={points} now={fetchedAt} />
            <p>
              {t.catalog.historySummary(
                fmt(Math.min(...points.map((p) => p.priceCents))),
                fmt(Math.max(...points.map((p) => p.priceCents))),
                fmt(points.at(-1)!.priceCents),
              )}{' '}
              <span className="text-muted">
                ({formatDate(points[0]!.capturedAt)} – {formatDate(points.at(-1)!.capturedAt)})
              </span>
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
