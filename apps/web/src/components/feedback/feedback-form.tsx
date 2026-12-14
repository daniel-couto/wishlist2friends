'use client';

import { useState } from 'react';
import type { FeedbackKind, FeedbackPlatform } from '@w2f/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField, SelectField, TextAreaField } from '@/components/ui/field';
import { clientFetch, errorMessage } from '@/lib/client-api';
import { formText } from '@/lib/form';
import { t } from '@/i18n';

const KINDS: FeedbackKind[] = ['bug', 'idea', 'praise', 'other'];

export function FeedbackForm({
  signedIn,
  from,
  initialKind,
  platform = 'web',
  appVersion = null,
}: {
  signedIn: boolean;
  from: string | null;
  initialKind: FeedbackKind;
  platform?: FeedbackPlatform;
  appVersion?: string | null;
}) {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (sent) {
    return (
      <div className="space-y-4">
        <Alert tone="success">{t.feedback.sent}</Alert>
        <Button variant="secondary" onClick={() => setSent(false)}>
          {t.feedback.sendAnother}
        </Button>
      </div>
    );
  }

  return (
    <form
      aria-label={t.feedback.title}
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const message = formText(form, 'message').trim();
        if (message.length < 5) {
          setError(t.feedback.tooShort);
          return;
        }
        setPending(true);
        setError(null);
        try {
          await clientFetch('/v1/feedback', {
            method: 'POST',
            body: {
              kind: formText(form, 'kind'),
              message,
              page: from,
              platform,
              appVersion,
              allowContact: signedIn && form.get('allowContact') === 'on',
            },
          });
          setSent(true);
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setPending(false);
        }
      }}
    >
      <SelectField
        label={t.feedback.kind}
        name="kind"
        defaultValue={initialKind}
        options={KINDS.map((value) => ({ value, label: t.feedback.kinds[value] ?? value }))}
      />
      <TextAreaField
        label={t.feedback.message}
        hint={t.feedback.messageHint}
        name="message"
        rows={6}
        minLength={5}
        maxLength={2000}
        required
      />
      {signedIn ? (
        <CheckboxField
          label={t.feedback.allowContact}
          hint={t.feedback.allowContactHint}
          name="allowContact"
        />
      ) : (
        <p className="text-sm text-muted">{t.feedback.anonymousNote}</p>
      )}
      {from ? (
        <p className="text-sm text-muted">
          {t.feedback.page}: <code>{from.split('/').slice(0, 2).join('/') || '/'}</code>
        </p>
      ) : null}
      {error ? <Alert>{error}</Alert> : null}
      <Button type="submit" disabled={pending}>
        {pending ? t.feedback.sending : t.feedback.send}
      </Button>
    </form>
  );
}
