import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { t } from '@/i18n';

export const metadata: Metadata = { robots: { index: true, follow: true } };

export default function HomePage() {
  return (
    <div className="space-y-12">
      <section className="space-y-5 pt-6">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">{t.home.title}</h1>
        <p className="max-w-2xl text-lg text-muted">{t.home.lead}</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/criar-conta" className={buttonClass('primary')}>
            {t.home.cta}
          </Link>
          <Link href="/entrar" className={buttonClass('secondary')}>
            {t.home.secondary}
          </Link>
        </div>
      </section>
      <ul className="grid gap-4 sm:grid-cols-3">
        {t.home.points.map((p) => (
          <li key={p.title} className="rounded-xl border border-border bg-surface p-5">
            <h2 className="font-semibold">{p.title}</h2>
            <p className="mt-2 text-sm text-muted">{p.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
