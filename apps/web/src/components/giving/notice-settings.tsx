'use client';

import type { GiftNotices } from '@w2f/contracts';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { CheckboxField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { t } from '@/i18n';

/** Each notice is off until the person turns it on, and saves as soon as it is ticked. */
export function NoticeSettings({ initial }: { initial: GiftNotices }) {
  const [notices, setNotices] = useState(initial);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  async function change(next: GiftNotices) {
    const before = notices;
    setNotices(next);
    setPending(true);
    setResult(null);
    try {
      await clientFetch('/v1/gift-notices', { method: 'PUT', body: next });
      setResult({ tone: 'success', text: t.notices.saved });
    } catch (error) {
      setNotices(before);
      setResult({ tone: 'error', text: errorMessage(error) });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <CheckboxField
        label={t.notices.priceDrops}
        hint={t.notices.priceDropsHint}
        checked={notices.priceDrops}
        disabled={pending}
        onChange={(event) => void change({ ...notices, priceDrops: event.target.checked })}
      />
      <CheckboxField
        label={t.notices.weeklyWish}
        hint={t.notices.weeklyWishHint}
        checked={notices.weeklyWish}
        disabled={pending}
        onChange={(event) => void change({ ...notices, weeklyWish: event.target.checked })}
      />
      {result ? <Alert tone={result.tone}>{result.text}</Alert> : null}
    </div>
  );
}
