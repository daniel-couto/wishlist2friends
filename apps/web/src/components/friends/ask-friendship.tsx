'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { FriendRequestLinkPreview, FriendRequestResult } from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { Button, buttonClass } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

export function AskFriendship({
  token,
  preview,
}: {
  token: string;
  preview: FriendRequestLinkPreview;
}) {
  const [state, setState] = useState(preview.state);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { ownerName } = preview;

  if (state === 'requested') {
    return (
      <Alert tone="success">
        <span className="block font-semibold">{t.askFriendship.sent}</span>
        <span className="block">{t.askFriendship.sentHint(ownerName)}</span>
      </Alert>
    );
  }
  if (state === 'you_blocked') {
    return (
      <div className="space-y-3">
        <Alert tone="info">{t.blocks.youBlocked}</Alert>
        <Link href="/amigos" className={buttonClass('secondary')}>
          {t.friends.title}
        </Link>
      </div>
    );
  }
  if (state !== 'can_request') {
    return (
      <div className="space-y-3">
        <Alert tone="info">
          {state === 'own_link' ? t.askFriendship.ownLink : t.invite.alreadyFriends}
        </Alert>
        <Link href="/amigos" className={buttonClass('secondary')}>
          {t.friends.title}
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <Alert tone="info">
        <span className="block font-semibold">{t.askFriendship.checkTitle}</span>
        <span className="block">{t.askFriendship.check(ownerName)}</span>
      </Alert>
      <p className="text-sm text-muted">{t.askFriendship.shares(ownerName)}</p>
      <Button
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          try {
            const r = await clientFetch<FriendRequestResult>(
              `/v1/friends/request-links/${token}/requests`,
              { method: 'POST' },
            );
            setState(r.state);
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setPending(false);
          }
        }}
      >
        {t.askFriendship.send}
      </Button>
      {error ? <Alert>{error}</Alert> : null}
    </div>
  );
}
