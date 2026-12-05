'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

export function GoogleButton({
  next,
  onError,
}: {
  next: string;
  onError: (message: string) => void;
}) {
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="secondary"
      className="w-full"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        try {
          const { url } = await clientFetch<{ url: string }>('/api/auth/sign-in/social', {
            method: 'POST',
            body: { provider: 'google', callbackURL: next, errorCallbackURL: '/entrar' },
          });
          window.location.assign(url);
        } catch (error) {
          onError(errorMessage(error));
          setPending(false);
        }
      }}
    >
      {t.auth.withGoogle}
    </Button>
  );
}
