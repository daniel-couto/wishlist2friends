import type { GiftIdea } from '@w2f/contracts';
import Link from 'next/link';
import { ReserveControls } from '@/components/items/reserve-controls';
import { formatDate, formatMoney, t } from '@/i18n';

export function GiftIdeaCard({ idea, returnTo }: { idea: GiftIdea; returnTo: string }) {
  const { price } = idea;
  return (
    <article className="flex gap-4 rounded-xl border border-border bg-surface p-4">
      {idea.imageProxyUrl ? (
        <img
          src={idea.imageProxyUrl}
          alt=""
          loading="lazy"
          className="size-20 shrink-0 rounded-lg object-contain"
        />
      ) : (
        <div className="size-20 shrink-0 rounded-lg bg-background" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1 space-y-2">
        <h3 className="font-semibold break-words">{idea.title}</h3>
        <p className="text-sm break-words text-muted">
          {t.reservations.forWhom(idea.friendName, idea.listTitle)}
        </p>
        {price ? (
          <p>
            <span className="font-semibold">{formatMoney(price.cents, price.currency)}</span>
            <span className="ml-2 text-xs text-muted">
              (
              {price.checkedAt
                ? t.item.priceAsOf(formatDate(price.checkedAt))
                : t.item.manualPriceOfOwner}
              )
            </span>
          </p>
        ) : null}
        {idea.note ? <p className="text-sm break-words">{idea.note}</p> : null}
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {price?.url ? (
            <a
              href={price.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-block underline"
            >
              {price.storeDomain ? t.giving.seeAt(price.storeDomain) : t.item.openStore}
              <span className="sr-only">{t.reservations.of(idea.title)} (abre em nova aba)</span>
            </a>
          ) : null}
          <Link href={`/amigos/listas/${idea.wishlistId}`} className="inline-block underline">
            {t.reservations.seeList}
            <span className="sr-only">{t.reservations.of(idea.title)}</span>
          </Link>
        </p>
        <ReserveControls
          basePath={`/v1/friend-wishlists/${idea.wishlistId}`}
          returnTo={returnTo}
          itemId={idea.itemId}
          desired={idea.desiredQuantity}
          reserved={idea.reservedQuantity}
          mine={0}
          signedIn
          doneHref="/presentear/reservas"
        />
      </div>
    </article>
  );
}
