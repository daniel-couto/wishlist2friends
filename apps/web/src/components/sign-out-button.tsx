'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { clientFetch } from '@/lib/client-api';
import { t } from '@/i18n';

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      className="rounded-md px-3 py-2 text-sm font-medium hover:bg-surface"
      onClick={async () => {
        setPending(true);
        try {
          await clientFetch('/api/auth/sign-out', { method: 'POST', body: {} });
        } finally {
          router.push('/');
          router.refresh();
        }
      }}
    >
      {t.nav.signOut}
    </button>
  );
}
