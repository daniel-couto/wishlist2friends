import type { OfferSummary } from '@w2f/contracts';
import { formatDate, formatMoney, t } from '@/i18n';

/** Best known offers of the product, cheapest first, each with its store and when we saw it. */
export function OffersList({ offers }: { offers: OfferSummary[] }) {
  if (offers.length === 0) return null;
  return (
    <div className="text-sm">
      <p className="font-medium">{t.catalog.offersTitle}</p>
      <ul className="mt-1 space-y-1">
        {offers.map((o) => {
          const availability = t.catalog.availability[o.availability];
          return (
            <li key={o.offerId} className="flex flex-wrap items-baseline gap-x-2">
              <a
                href={o.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="underline"
              >
                {o.storeDomain}
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
              <span className="font-semibold">
                {o.priceCents != null && o.currency
                  ? formatMoney(o.priceCents, o.currency)
                  : t.catalog.noPrice}
              </span>
              <span className="text-xs text-muted">
                {[
                  availability,
                  o.lastCheckedAt ? t.catalog.checkedAt(formatDate(o.lastCheckedAt)) : null,
                  o.monitored ? null : t.catalog.notMonitored,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-1 text-xs text-muted">{t.catalog.pricesMayChange}</p>
    </div>
  );
}
