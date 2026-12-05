import { formatMoney, t } from '@/i18n';

export function PoolProgress({
  declaredCents,
  confirmedCents,
  targetCents,
}: {
  declaredCents: number;
  confirmedCents: number;
  targetCents: number;
}) {
  const pct = Math.min(100, Math.round((confirmedCents / targetCents) * 100));
  const declaredPct = Math.min(100, Math.round((declaredCents / targetCents) * 100));
  return (
    <div className="space-y-1">
      <div
        role="progressbar"
        aria-label={t.pool.progressLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="relative h-3 overflow-hidden rounded-full bg-background"
      >
        <div
          className="absolute inset-y-0 left-0 bg-accent/30"
          style={{ width: `${declaredPct}%` }}
        />
        <div className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-sm">
        {t.pool.progress(
          formatMoney(declaredCents, 'BRL'),
          formatMoney(confirmedCents, 'BRL'),
          formatMoney(targetCents, 'BRL'),
        )}
      </p>
    </div>
  );
}
