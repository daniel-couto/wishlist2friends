'use client';

import { useState } from 'react';
import type { FriendInvite } from '@w2f/contracts';
import { Button } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formatDate, t } from '@/i18n';

export function InviteCreator({ publicBaseUrl }: { publicBaseUrl: string }) {
  const [invite, setInvite] = useState<FriendInvite | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const link = invite ? `${publicBaseUrl}/convite/${invite.token}` : '';

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{t.friends.inviteHelp}</p>
      <Button
        onClick={async () => {
          setError(null);
          setCopied(false);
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
        <div className="space-y-2">
          <label className="block text-sm font-medium" htmlFor="invite-link">
            {t.friends.inviteLink}
          </label>
          <input
            id="invite-link"
            readOnly
            value={link}
            className="block min-h-11 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm"
            onFocus={(e) => e.currentTarget.select()}
          />
          <p className="text-sm text-muted">
            {t.friends.inviteExpires(formatDate(invite.expiresAt))}
          </p>
          <Button
            variant="secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(link);
              setCopied(true);
            }}
          >
            {t.friends.inviteCopy}
          </Button>
        </div>
      ) : null}
      <p role="status" className="text-sm text-success">
        {copied ? t.friends.inviteCopied : ''}
      </p>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
