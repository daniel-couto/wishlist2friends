'use client';

import { useState } from 'react';
import type { FriendInvite } from '@w2f/contracts';
import { Button } from '@/components/ui/button';
import { CopyLinkField } from './copy-link-field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

export function InviteCreator({ publicBaseUrl }: { publicBaseUrl: string }) {
  const [invite, setInvite] = useState<FriendInvite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const link = invite ? `${publicBaseUrl}/convite/${invite.token}` : '';

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{t.friends.inviteHelp}</p>
      <Button
        onClick={async () => {
          setError(null);
          try {
            setInvite(await clientFetch<FriendInvite>('/v1/friends/invites', { method: 'POST' }));
          } catch (err) {
            setError(errorMessage(err));
          }
        }}
      >
        {t.friends.inviteCreate}
      </Button>
      {invite ? (
        <CopyLinkField
          key={invite.token}
          id="invite-link"
          link={link}
          expiresAt={invite.expiresAt}
          label={t.friends.inviteLink}
          copyLabel={t.friends.inviteCopy}
          copiedLabel={t.friends.inviteCopied}
        />
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
