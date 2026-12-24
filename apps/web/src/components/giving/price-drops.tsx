import { GiftNoticesSchema, PriceDropListSchema } from '@w2f/contracts';
import Link from 'next/link';
import { GiftIdeaCard } from '@/components/giving/gift-idea-card';
import { serverGet } from '@/lib/server-api';
import { t } from '@/i18n';

/** Friends' items that cost less than a week ago, and the way into the e-mail notice (ADR-0048). */
export async function PriceDrops() {
  const returnTo = '/presentear';
  const [drops, notices] = await Promise.all([
    serverGet('/v1/price-drops', PriceDropListSchema, { returnTo }),
    serverGet('/v1/gift-notices', GiftNoticesSchema, { returnTo }),
  ]);
  if (!drops || !notices) return null;
  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{t.giving.drops}</h2>
        <p className="text-sm text-muted">
          {drops.items.length === 0 ? t.giving.noDrops : t.giving.dropsHelp}{' '}
          <Link href="/conta#avisos" className="font-semibold text-foreground underline">
            {notices.priceDrops ? t.giving.noticeIsOn : t.giving.turnNoticeOn}
          </Link>
        </p>
      </div>
      {drops.items.length > 0 ? (
        <ul className="space-y-3" aria-label={t.giving.drops}>
          {drops.items.map((drop) => (
            <li key={drop.itemId}>
              <GiftIdeaCard
                idea={drop}
                returnTo={returnTo}
                fromCents={drop.fromCents}
                mine={drop.mine}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
