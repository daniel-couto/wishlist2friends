import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { GiftIdeaListSchema } from '@w2f/contracts';
import { BudgetPicker } from '@/components/giving/budget-picker';
import { GiftIdeaCard } from '@/components/giving/gift-idea-card';
import { PriceDrops } from '@/components/giving/price-drops';
import { WeeklyWish } from '@/components/giving/weekly-wish';
import { buttonClass } from '@/components/ui/button';
import { parseBudget } from '@/lib/budget';
import { serverGet } from '@/lib/server-api';
import { formatWholeReais, t } from '@/i18n';

export const metadata: Metadata = { title: t.giving.title, robots: { index: false } };

type SearchParams = PageProps<'/presentear'>['searchParams'];

async function Ideas({ searchParams }: { searchParams: SearchParams }) {
  const budget = parseBudget((await searchParams).ate);
  const returnTo = `/presentear?ate=${budget}`;
  const ideas = await serverGet(`/v1/gift-ideas?maxCents=${budget * 100}`, GiftIdeaListSchema, {
    returnTo,
  });
  if (!ideas) return null;
  const heading = t.giving.treats(formatWholeReais(budget));
  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{heading}</h2>
        <p className="text-sm text-muted">{t.giving.treatsHelp}</p>
      </div>
      <BudgetPicker budget={budget} />
      {ideas.items.length === 0 ? (
        <p className="text-muted">{t.giving.noIdeas}</p>
      ) : (
        <ul className="space-y-3" aria-label={heading}>
          {ideas.items.map((idea) => (
            <li key={idea.itemId}>
              <GiftIdeaCard idea={idea} returnTo={returnTo} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function GivingPage({ searchParams }: PageProps<'/presentear'>) {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-2xl font-bold">{t.giving.title}</h1>
        <p className="text-muted">{t.giving.lead}</p>
        <Link href="/presentear/reservas" className={buttonClass('secondary')}>
          {t.reservations.title}
        </Link>
      </div>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <div className="space-y-10">
          <WeeklyWish />
          <PriceDrops />
          <Ideas searchParams={searchParams} />
        </div>
      </Suspense>
    </div>
  );
}
