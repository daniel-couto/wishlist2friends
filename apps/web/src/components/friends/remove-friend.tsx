'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

export function RemoveFriend({ userId, name }: { userId: string; name: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button
        variant="ghost"
        onClick={async () => {
          if (!window.confirm(t.friends.removeConfirm(name))) return;
          try {
            await clientFetch(`/v1/friends/${userId}`, { method: 'DELETE' });
            router.refresh();
          } catch (err) {
            setError(errorMessage(err));
          }
        }}
      >
        {t.friends.remove}
        <span className="sr-only">: {name}</span>
      </Button>
      {error ? (
        <span role="alert" className="text-sm text-danger">
          {error}
        </span>
      ) : null}
    </>
  );
}
