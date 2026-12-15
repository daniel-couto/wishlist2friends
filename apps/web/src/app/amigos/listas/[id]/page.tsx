import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import {
  PoolViewListSchema,
  SharedWishlistSchema,
  StoreSuggestionListSchema,
} from '@w2f/contracts';
import { SharedListView } from '@/components/shared/shared-list-view';
import { serverGet } from '@/lib/server-api';
import { t } from '@/i18n';

export const metadata: Metadata = { robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function FriendList({ params }: { params: PageProps<'/amigos/listas/[id]'>['params'] }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const returnTo = `/amigos/listas/${id}`;
  const [list, pools, suggestions] = await Promise.all([
    serverGet(`/v1/friend-wishlists/${id}`, SharedWishlistSchema, { returnTo }),
    serverGet(`/v1/friend-wishlists/${id}/pools`, PoolViewListSchema, { returnTo }),
    serverGet(`/v1/friend-wishlists/${id}/store-suggestions`, StoreSuggestionListSchema, {
      returnTo,
      onForbidden: 'null',
    }),
  ]);
  if (!list) return null;
  return (
    <SharedListView
      list={list}
      pools={pools?.items ?? []}
      basePath={`/v1/friend-wishlists/${id}`}
      returnTo={returnTo}
      signedIn
      suggestions={suggestions?.items ?? null}
    />
  );
}

export default function FriendListPage({ params }: PageProps<'/amigos/listas/[id]'>) {
  return (
    <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
      <FriendList params={params} />
    </Suspense>
  );
}
