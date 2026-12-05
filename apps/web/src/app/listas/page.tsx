import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { WishlistListSchema } from '@w2f/contracts';
import { CreateListForm } from '@/components/lists/create-list-form';
import { Card } from '@/components/ui/card';
import { serverGet } from '@/lib/server-api';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.lists.title };

async function MyLists() {
  const data = await serverGet('/v1/wishlists', WishlistListSchema, { returnTo: '/listas' });
  const lists = data?.items ?? [];
  return (
    <>
      {lists.length === 0 ? (
        <p className="text-muted">{t.lists.empty}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {lists.map((list) => (
            <li key={list.id}>
              <Link
                href={`/listas/${list.id}`}
                className="block rounded-xl border border-border bg-surface p-4 hover:border-accent"
              >
                <span className="block font-semibold">{list.title}</span>
                <span className="text-sm text-muted">
                  {t.lists.visibility[list.visibility]} · {t.lists.itemCount(list.itemCount)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Card>
        <h2 className="mb-4 text-lg font-semibold">{t.lists.createTitle}</h2>
        <CreateListForm />
      </Card>
    </>
  );
}

export default function MyListsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.lists.title}</h1>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <MyLists />
      </Suspense>
    </div>
  );
}
