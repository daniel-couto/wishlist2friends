'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FriendRequestLink } from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';
import { CopyLinkField } from './copy-link-field';

export function FriendRequestLinkManager({
  link,
  publicBaseUrl,
}: {
  link: FriendRequestLink | null;
  publicBaseUrl: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function change(method: 'POST' | 'DELETE', confirmation?: string) {
    if (confirmation && !window.confirm(confirmation)) return;
    setPending(true);
    setError(null);
    try {
      await clientFetch('/v1/friends/request-link', { method });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{t.friendRequests.linkHelp}</p>
      {link ? (
        <>
          <CopyLinkField
            key={link.token}
            id="friend-request-link"
            link={`${publicBaseUrl}/pedido/${link.token}`}
            expiresAt={link.expiresAt}
            label={t.friendRequests.linkLabel}
            copyLabel={t.friendRequests.linkCopy}
            copiedLabel={t.friendRequests.linkCopied}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              disabled={pending}
              onClick={() => change('POST', t.friendRequests.linkReplaceConfirm)}
            >
              {t.friendRequests.linkReplace}
            </Button>
            <Button
              variant="ghost"
              disabled={pending}
              onClick={() => change('DELETE', t.friendRequests.linkTurnOffConfirm)}
            >
              {t.friendRequests.linkTurnOff}
            </Button>
          </div>
        </>
      ) : (
        <Button disabled={pending} onClick={() => change('POST')}>
          {t.friendRequests.linkCreate}
        </Button>
      )}
      {error ? <Alert>{error}</Alert> : null}
    </div>
  );
}
