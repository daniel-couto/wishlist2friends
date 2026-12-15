import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import {
  MyPaymentDetailsSchema,
  OwnerPoolListSchema,
  StoreSuggestionListSchema,
  WishlistDetailSchema,
} from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { AddItem } from '@/components/items/add-item';
import { OwnerItem } from '@/components/items/owner-item';
import { ListSettings } from '@/components/lists/list-settings';
import { Card } from '@/components/ui/card';
import { publicBaseUrl } from '@/lib/public-url';
import { serverGet } from '@/lib/server-api';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.lists.title };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function ListDetail({ params }: { params: PageProps<'/listas/[id]'>['params'] }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const returnTo = `/listas/${id}`;
  const [detail, pools, pix, suggestions, baseUrl] = await Promise.all([
    serverGet(`/v1/wishlists/${id}`, WishlistDetailSchema, { returnTo }),
    serverGet(`/v1/wishlists/${id}/pools`, OwnerPoolListSchema, { returnTo }),
    serverGet('/v1/me/payment-details', MyPaymentDetailsSchema, { returnTo }),
    // A suspended list has no friend view, so no suggestions either (404 would hide the page).
    serverGet(`/v1/wishlists/${id}/store-suggestions`, StoreSuggestionListSchema, {
      returnTo,
      onForbidden: 'null',
    }).catch(() => null),
    publicBaseUrl(),
  ]);
  if (!detail) return null;
  const poolByItem = new Map((pools?.items ?? []).map((p) => [p.itemId, p]));
  const { wishlist, items } = detail;
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold break-words">{wishlist.title}</h1>
        {wishlist.description ? <p className="mt-1 text-muted">{wishlist.description}</p> : null}
        <p className="mt-1 text-sm text-muted">
          {t.lists.visibility[wishlist.visibility]} · {t.lists.itemCount(wishlist.itemCount)}
        </p>
      </div>
      {wishlist.suspended ? <Alert>{t.list.suspended}</Alert> : null}
      <Card>
        <h2 className="mb-4 text-lg font-semibold">{t.item.addTitle}</h2>
        <AddItem wishlistId={wishlist.id} />
      </Card>
      {items.length === 0 ? (
        <p className="text-muted">{t.list.noItems}</p>
      ) : (
        <ul className="space-y-3" aria-label="Itens da lista">
          {items.map((item) => (
            <OwnerItem
              key={item.id}
              item={item}
              pool={poolByItem.get(item.id) ?? null}
              hasPix={pix?.details != null}
              suggestions={
                suggestions ? suggestions.items.filter((x) => x.itemId === item.id) : null
              }
            />
          ))}
        </ul>
      )}
      <Card>
        <h2 className="mb-4 text-lg font-semibold">{t.list.settings}</h2>
        <ListSettings list={wishlist} publicBaseUrl={baseUrl} />
      </Card>
    </>
  );
}

export default function ListPage({ params }: PageProps<'/listas/[id]'>) {
  return (
    <div className="space-y-6">
      <Link href="/listas" className="text-sm underline">
        ← {t.list.back}
      </Link>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <ListDetail params={params} />
      </Suspense>
    </div>
  );
}
