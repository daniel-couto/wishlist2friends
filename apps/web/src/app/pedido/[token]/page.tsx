import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { FriendRequestLinkPreviewSchema } from '@w2f/contracts';
import { AskFriendship } from '@/components/friends/ask-friendship';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { serverGet } from '@/lib/server-api';
import { t } from '@/i18n';

export const metadata: Metadata = {
  title: t.askFriendship.title,
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

async function RequestLink({ params }: { params: PageProps<'/pedido/[token]'>['params'] }) {
  const { token } = await params;
  if (!TOKEN.test(token)) notFound();
  const preview = await serverGet(
    `/v1/friends/request-links/${token}`,
    FriendRequestLinkPreviewSchema,
    { onUnauthorized: 'null' },
  );
  if (!preview) {
    const next = encodeURIComponent(`/pedido/${token}`);
    return (
      <Card>
        <p className="mb-4">{t.askFriendship.signIn}</p>
        <div className="flex flex-wrap gap-2">
          <Link href={`/entrar?next=${next}`} className={buttonClass()}>
            {t.nav.signIn}
          </Link>
          <Link href={`/criar-conta?next=${next}`} className={buttonClass('secondary')}>
            {t.nav.signUp}
          </Link>
        </div>
      </Card>
    );
  }
  return (
    <Card>
      <p className="mb-4 font-medium">{t.askFriendship.from(preview.ownerName)}</p>
      <AskFriendship token={token} preview={preview} />
    </Card>
  );
}

export default function RequestLinkPage({ params }: PageProps<'/pedido/[token]'>) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.askFriendship.title}</h1>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <RequestLink params={params} />
      </Suspense>
    </div>
  );
}
