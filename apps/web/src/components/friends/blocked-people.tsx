'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { BlockedPerson } from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formatDate, t } from '@/i18n';

export function BlockedPeople({ people }: { people: BlockedPerson[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (people.length === 0) return null;

  async function unblock(person: BlockedPerson) {
    if (!window.confirm(t.blocks.unblockConfirm(person.name))) return;
    setPending(true);
    setError(null);
    try {
      await clientFetch(`/v1/friends/blocks/${person.userId}`, { method: 'DELETE' });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">{t.blocks.title}</h2>
      <p className="mb-4 text-sm text-muted">{t.blocks.help}</p>
      <ul className="divide-y divide-border" aria-label={t.blocks.title}>
        {people.map((p) => (
          <li
            key={p.userId}
            className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
          >
            <div>
              <p className="font-semibold break-words">{p.name}</p>
              <p className="text-sm text-muted">{t.blocks.since(formatDate(p.blockedAt))}</p>
            </div>
            <Button variant="secondary" disabled={pending} onClick={() => unblock(p)}>
              {t.blocks.unblock}
              <span className="sr-only">: {p.name}</span>
            </Button>
          </li>
        ))}
      </ul>
      {error ? <Alert>{error}</Alert> : null}
    </Card>
  );
}
