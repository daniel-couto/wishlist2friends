import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import {
  PoolViewListSchema,
  SharedWishlistSchema,
  StoreSuggestionListSchema,
} from '@w2f/contracts';
import { SharedListView } from '@/components/shared/shared-list-view';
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
  const [list, pools, user] = await Promise.all([
    loadShared(token),
    serverGet(`/v1/shared/${token}/pools`, PoolViewListSchema, { onUnauthorized: 'null' }),
    getCurrentUser(),
  ]);
  if (!list) notFound();
  // "Outras lojas" only for the owner and confirmed friends (ADR-0038), never for the link alone.
  const suggestions = user
    ? await serverGet(`/v1/shared/${token}/store-suggestions`, StoreSuggestionListSchema, {
        onUnauthorized: 'null',
        onForbidden: 'null',
      })
    : null;
  return (
    <SharedListView
      list={list}
      pools={pools?.items ?? []}
      basePath={`/v1/shared/${token}`}
      returnTo={`/l/${token}`}
      signedIn={user != null}
      suggestions={suggestions?.items ?? null}
    />
  );
}

export default function SharedListPage({ params }: PageProps<'/l/[token]'>) {
  return (
    <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
      <SharedList params={params} />
    </Suspense>
  );
}
