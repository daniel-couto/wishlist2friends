import type { Metadata } from 'next';
import { Suspense } from 'react';
import type { FeedbackKind } from '@w2f/contracts';
import { FeedbackForm } from '@/components/feedback/feedback-form';
import { Card } from '@/components/ui/card';
import { getCurrentUser } from '@/lib/session';
import { t } from '@/i18n';

export const metadata: Metadata = { title: t.feedback.title, description: t.feedback.lead };

const KINDS = new Set<string>(['bug', 'idea', 'praise', 'other']);

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function Form({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // The form must work even when the api is having trouble: that is when people write.
  const [params, user] = await Promise.all([searchParams, getCurrentUser().catch(() => null)]);
  const de = first(params.de);
  const tipo = first(params.tipo);
  // The Android app opens this page with plataforma=android and its version (ADR-0037).
  const android = first(params.plataforma) === 'android';
  return (
    <FeedbackForm
      signedIn={user !== null}
      // Only same-site paths; anything else is ignored.
      from={de?.startsWith('/') && !de.startsWith('//') ? de.slice(0, 200) : null}
      initialKind={(tipo && KINDS.has(tipo) ? tipo : 'bug') as FeedbackKind}
      platform={android ? 'android' : 'web'}
      appVersion={android ? (first(params.versao)?.slice(0, 40) ?? null) : null}
    />
  );
}

/** Open to everyone, with or without an account (ADR-0037). */
export default function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">{t.feedback.title}</h1>
        <p className="text-muted">{t.feedback.lead}</p>
      </header>
      <Card>
        <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
          <Form searchParams={searchParams} />
        </Suspense>
      </Card>
    </div>
  );
}
