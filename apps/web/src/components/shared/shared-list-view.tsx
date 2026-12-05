import type { PoolView, SharedWishlist } from '@w2f/contracts';
import { OffersList } from '@/components/items/offers-list';
import { Price } from '@/components/items/price';
import { PriceHistory } from '@/components/items/price-history';
import { ReserveControls } from '@/components/items/reserve-controls';
import { FriendPool } from '@/components/pools/friend-pool';
import { Alert } from '@/components/ui/alert';
import { t } from '@/i18n';
import { ReportButton } from './report-button';

/**
 * What a friend sees, whether they came through the share link or through friendship.
 * `basePath` is the api prefix for that access path (reservations, pools, report).
 */
export function SharedListView({
  list,
  pools,
  basePath,
  returnTo,
  signedIn,
}: {
  list: SharedWishlist;
  pools: PoolView[];
  basePath: string;
  returnTo: string;
  signedIn: boolean;
}) {
  const poolByItem = new Map(pools.map((p) => [p.itemId, p]));
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted">{t.shared.by(list.ownerName)}</p>
        <h1 className="text-2xl font-bold break-words">{list.title}</h1>
        {list.description ? <p className="mt-1 text-muted">{list.description}</p> : null}
      </div>
      {list.viewerIsOwner ? (
        <Alert tone="info">{t.shared.ownerNotice}</Alert>
      ) : (
        <p className="text-sm text-muted">{t.shared.secretHint}</p>
      )}
      {list.items.length === 0 ? (
        <p className="text-muted">{t.shared.empty}</p>
      ) : (
        <ul className="space-y-3" aria-label="Itens da lista">
          {list.items.map((item) => {
            const remaining = Math.max(0, item.desiredQuantity - item.reservedQuantity);
            const pool = poolByItem.get(item.id);
            return (
              <li
                key={item.id}
                className="flex gap-4 rounded-xl border border-border bg-surface p-4"
              >
                {item.imageProxyUrl ? (
                  <img
                    src={item.imageProxyUrl}
                    alt=""
                    loading="lazy"
                    className="size-20 shrink-0 rounded-lg object-contain"
                  />
                ) : (
                  <div className="size-20 shrink-0 rounded-lg bg-background" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <h2 className="font-semibold break-words">{item.title}</h2>
                  <Price
                    cents={item.priceCents}
                    currency={item.currency}
                    source={item.priceSource}
                    capturedAt={item.priceCapturedAt}
                  />
                  {item.note ? <p className="text-sm">{item.note}</p> : null}
                  <OffersList offers={item.offers} />
                  {item.offerId ? <PriceHistory offerId={item.offerId} /> : null}
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-block text-sm underline"
                    >
                      {t.item.openStore}
                      <span className="sr-only"> (abre em nova aba)</span>
                    </a>
                  ) : null}
                  {list.viewerIsOwner ? null : (
                    <>
                      <p className="text-sm font-medium">
                        {item.myReservedQuantity > 0
                          ? t.shared.youReserved(item.myReservedQuantity)
                          : remaining === 0
                            ? t.shared.fullyReserved
                            : t.shared.remaining(remaining)}
                      </p>
                      {remaining > 0 || item.myReservedQuantity > 0 ? (
                        <ReserveControls
                          basePath={basePath}
                          returnTo={returnTo}
                          itemId={item.id}
                          desired={item.desiredQuantity}
                          reserved={item.reservedQuantity}
                          mine={item.myReservedQuantity}
                          signedIn={signedIn}
                        />
                      ) : null}
                    </>
                  )}
                  {pool ? (
                    <FriendPool
                      pool={pool}
                      contributionsPath={`${basePath}/pools/${pool.id}/contributions`}
                      signedIn={signedIn}
                      returnTo={returnTo}
                      viewerIsOwner={list.viewerIsOwner}
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {signedIn && !list.viewerIsOwner ? <ReportButton path={`${basePath}/report`} /> : null}
    </div>
  );
}
