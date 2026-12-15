import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { InvitePreviewSchema } from '@w2f/contracts';
import { AcceptInvite } from '@/components/friends/accept-invite';
import { Alert } from '@/components/ui/alert';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { serverGet } from '@/lib/server-api';
import { t } from '@/i18n';

export const metadata: Metadata = {
  title: t.invite.title,
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

async function Invite({ params }: { params: PageProps<'/convite/[token]'>['params'] }) {
  const { token } = await params;
  if (!TOKEN.test(token)) notFound();
  const returnTo = `/convite/${token}`;
  const preview = await serverGet(`/v1/friends/invites/${token}`, InvitePreviewSchema, {
    onUnauthorized: 'null',
  });
  if (!preview) {
    return (
      <Card>
        <p className="mb-4">{t.invite.signIn}</p>
        <div className="flex flex-wrap gap-2">
          <Link href={`/entrar?next=${encodeURIComponent(returnTo)}`} className={buttonClass()}>
            {t.nav.signIn}
          </Link>
          <Link
            href={`/criar-conta?next=${encodeURIComponent(returnTo)}`}
            className={buttonClass('secondary')}
          >
            {t.nav.signUp}
          </Link>
        </div>
      </Card>
    );
  }
  return (
    <Card>
      <p className="mb-2 font-medium">{t.invite.from(preview.inviterName)}</p>
      {preview.inviterEmail ? (
        <div className="mb-4 space-y-2">
          <p className="text-sm">
            {t.invite.email}:{' '}
            <strong className="text-base break-all">{preview.inviterEmail}</strong>
          </p>
          <Alert tone="info">
            <span className="block font-semibold">{t.invite.checkTitle}</span>
            <span className="block">{t.invite.check}</span>
            <span className="mt-1 block text-sm">{t.invite.checkWhy}</span>
          </Alert>
        </div>
      ) : null}
      <p className="mb-4 text-sm text-muted">{t.invite.explain}</p>
      <AcceptInvite token={token} preview={preview} />
    </Card>
  );
}

export default function InvitePage({ params }: PageProps<'/convite/[token]'>) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.invite.title}</h1>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <Invite params={params} />
      </Suspense>
    </div>
  );
}
