'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { InvitePreview } from '@w2f/contracts';
import { Button, buttonClass } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

export function AcceptInvite({ token, preview }: { token: string; preview: InvitePreview }) {
  const [friendId, setFriendId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (friendId || preview.alreadyFriends) {
    return (
      <div className="space-y-3">
        <Alert tone="success">{friendId ? t.invite.accepted : t.invite.alreadyFriends}</Alert>
        <Link href="/amigos" className={buttonClass('secondary')}>
          {t.friends.title}
        </Link>
      </div>
    );
  }
  if (preview.refusal) {
    return <Alert tone="error">{t.invite.refusal[preview.refusal]}</Alert>;
  }
  return (
    <div className="space-y-3">
      <Button
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          try {
            const r = await clientFetch<{ friendId: string }>(
              `/v1/friends/invites/${token}/accept`,
              { method: 'POST' },
            );
            setFriendId(r.friendId);
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setPending(false);
          }
        }}
      >
        {t.invite.accept}
      </Button>
      {error ? <Alert>{error}</Alert> : null}
    </div>
  );
}
