import { WeeklyWishSchema } from '@w2f/contracts';
import { GiftIdeaCard } from '@/components/giving/gift-idea-card';
import { serverGet } from '@/lib/server-api';
import { t } from '@/i18n';

/** One friend's wish, the same all week (ADR-0050). Nothing to show, no section. */
export async function WeeklyWish() {
  const returnTo = '/presentear';
  const wish = await serverGet('/v1/weekly-wish', WeeklyWishSchema, { returnTo });
  if (!wish?.item) return null;
  return (
    <section className="space-y-4" aria-labelledby="desejo-da-semana">
      <div className="space-y-1">
        <h2 id="desejo-da-semana" className="text-lg font-semibold">
          {t.giving.weekly}
        </h2>
        <p className="text-sm text-muted">{t.giving.weeklyHelp}</p>
      </div>
      <GiftIdeaCard idea={wish.item} returnTo={returnTo} />
    </section>
  );
}
