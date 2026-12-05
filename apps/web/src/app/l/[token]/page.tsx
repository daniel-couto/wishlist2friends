import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { SharedWishlistSchema } from '@w2f/contracts';
import { OffersList } from '@/components/items/offers-list';
import { Price } from '@/components/items/price';
import { PriceHistory } from '@/components/items/price-history';
import { ReserveControls } from '@/components/items/reserve-controls';
import { Alert } from '@/components/ui/alert';
import { getCurrentUser } from '@/lib/session';
import { serverGet } from '@/lib/server-api';
import { t } from '@/i18n';

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

function loadShared(token: string) {
  if (!TOKEN.test(token)) notFound();
  return serverGet(`/v1/shared/${token}`, SharedWishlistSchema, { onUnauthorized: 'null' });
}

export async function generateMetadata({ params }: PageProps<'/l/[token]'>): Promise<Metadata> {
  const list = await loadShared((await params).token);
  if (!list) return {};
  return {
    title: list.title,
    description: t.shared.by(list.ownerName),
    // Noindex unless the owner opted in (ADR-0016). The token is the only secret: no referrer.
    robots: list.allowIndexing ? { index: true, follow: false } : { index: false, follow: false },
    referrer: 'no-referrer',
  };
}

async function SharedList({ params }: { params: PageProps<'/l/[token]'>['params'] }) {
  const { token } = await params;
  const [list, user] = await Promise.all([loadShared(token), getCurrentUser()]);
  if (!list) notFound();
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
                          token={token}
                          itemId={item.id}
                          desired={item.desiredQuantity}
                          reserved={item.reservedQuantity}
                          mine={item.myReservedQuantity}
                          signedIn={user != null}
                        />
                      ) : null}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function SharedListPage({ params }: PageProps<'/l/[token]'>) {
  return (
    <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
      <SharedList params={params} />
    </Suspense>
  );
}
