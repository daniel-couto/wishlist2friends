import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { FriendWishlistsSchema } from '@w2f/contracts';
import { serverGet } from '@/lib/server-api';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.friends.title, robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function FriendLists({ params }: { params: PageProps<'/amigos/[userId]'>['params'] }) {
  const { userId } = await params;
  if (!UUID.test(userId)) notFound();
  const data = await serverGet(`/v1/friends/${userId}/wishlists`, FriendWishlistsSchema, {
    returnTo: `/amigos/${userId}`,
  });
  if (!data) return null;
  return (
    <>
      <h1 className="text-2xl font-bold">{t.friends.listsOf(data.ownerName)}</h1>
      {data.items.length === 0 ? (
        <p className="text-muted">{t.friends.noLists}</p>
      ) : (
        <ul className="space-y-3">
          {data.items.map((l) => (
            <li key={l.id}>
              <Link
                href={`/amigos/listas/${l.id}`}
                className="block rounded-xl border border-border bg-surface p-4 hover:border-accent"
              >
                <span className="font-semibold">{l.title}</span>
                <span className="block text-sm text-muted">{t.lists.itemCount(l.itemCount)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function FriendListsPage({ params }: PageProps<'/amigos/[userId]'>) {
  return (
    <div className="space-y-6">
      <Link href="/amigos" className="text-sm underline">
        ← {t.friends.back}
      </Link>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <FriendLists params={params} />
      </Suspense>
    </div>
  );
}
