'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, buttonClass } from '@/components/ui/button';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

/** Data export and account deletion. `only="delete"` serves the public deletion page. */
export function AccountActions({ only }: { only?: 'delete' } = {}) {
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <div className="space-y-6">
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      {only === 'delete' ? null : (
        <div className="space-y-2">
          {/* A plain link: the browser downloads the attachment with the session cookie. */}
          <a href="/v1/me/export" className={buttonClass('secondary')} download>
            {t.account.export}
          </a>
          <p className="text-sm text-muted">{t.account.exportHelp}</p>
        </div>
      )}
      <div className="space-y-2">
        <Button
          variant="danger"
          disabled={pending}
          onClick={async () => {
            if (!window.confirm(t.account.deleteConfirm)) return;
            setPending(true);
            try {
              await clientFetch('/api/auth/delete-user', {
                method: 'POST',
                body: { callbackURL: '/conta-excluida' },
              });
              setMessage({ tone: 'success', text: t.account.deleteSent });
            } catch (err) {
              setMessage({ tone: 'error', text: errorMessage(err) });
            } finally {
              setPending(false);
            }
          }}
        >
          {t.account.delete}
        </Button>
        <p className="text-sm text-muted">{t.account.deleteHelp}</p>
      </div>
    </div>
  );
}
