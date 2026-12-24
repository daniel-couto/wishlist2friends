'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

/** Blocks a friend, or who sent a request: `path` says which. */
export function BlockPerson({
  path,
  name,
  disabled,
}: {
  path: `/v1/friends/${string}/block`;
  name: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button
        variant="ghost"
        disabled={disabled || pending}
        onClick={async () => {
          if (!window.confirm(t.blocks.confirm(name))) return;
          setPending(true);
          setError(null);
          try {
            await clientFetch(path, { method: 'POST' });
            router.refresh();
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setPending(false);
          }
        }}
      >
        {t.blocks.block}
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
