'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FriendRequest } from '@w2f/contracts';
import { BlockPerson } from '@/components/friends/block-person';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formatDate, t } from '@/i18n';

export function FriendRequestInbox({ requests }: { requests: FriendRequest[] }) {
  if (requests.length === 0) return null;
  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">{t.friendRequests.title}</h2>
      <p className="mb-4 text-sm text-muted">{t.friendRequests.declineHint}</p>
      <ul className="divide-y divide-border" aria-label={t.friendRequests.title}>
        {requests.map((r) => (
          <RequestRow key={r.id} request={r} />
        ))}
      </ul>
    </Card>
  );
}

/** Approving takes two steps: the first shows who to check with, the second makes them friends. */
function RequestRow({ request }: { request: FriendRequest }) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(action: 'approve' | 'decline') {
    setPending(true);
    setError(null);
    try {
      await clientFetch(`/v1/friends/requests/${request.id}/${action}`, { method: 'POST' });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setPending(false);
    }
  }

  return (
    <li className="space-y-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold break-words">{request.name}</p>
          <p className="text-sm break-all">{request.email}</p>
          <p className="text-sm text-muted">
            {t.friendRequests.askedOn(formatDate(request.createdAt))}
          </p>
        </div>
        {checking ? null : (
          <div className="flex flex-wrap gap-1">
            <Button disabled={pending} onClick={() => setChecking(true)}>
              {t.friendRequests.approve}
              <span className="sr-only">{t.friendRequests.of(request.name)}</span>
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => decide('decline')}>
              {t.friendRequests.decline}
              <span className="sr-only">{t.friendRequests.of(request.name)}</span>
            </Button>
            <BlockPerson
              path={`/v1/friends/requests/${request.id}/block`}
              name={request.name}
              disabled={pending}
            />
          </div>
        )}
      </div>
      {checking ? (
        <div className="space-y-3">
          <Alert tone="info">
            <span className="block font-semibold">{t.friendRequests.checkTitle(request.name)}</span>
            <span className="block">
              {t.friendRequests.check} <strong className="break-all">{request.email}</strong>
            </span>
            <span className="mt-1 block">{t.friendRequests.checkWhy}</span>
          </Alert>
          <div className="flex flex-wrap gap-2">
            <Button disabled={pending} onClick={() => decide('approve')}>
              {t.friendRequests.confirm}
            </Button>
            <Button variant="secondary" disabled={pending} onClick={() => setChecking(false)}>
              {t.friendRequests.back}
            </Button>
          </div>
        </div>
      ) : null}
      {error ? <Alert>{error}</Alert> : null}
    </li>
  );
}
