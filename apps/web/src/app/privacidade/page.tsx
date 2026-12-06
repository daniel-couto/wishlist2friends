import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LegalDocumentView } from '@/components/legal/legal-document';
import { legalContext } from '@/lib/legal';
import { t } from '@/i18n';

const summary = t.legal.privacy({ operator: '', contactEmail: '' });

export const metadata: Metadata = {
  title: summary.title,
  description: summary.description,
  robots: { index: true, follow: true },
};

async function Document() {
  return <LegalDocumentView doc={t.legal.privacy(await legalContext())} />;
}

export default function PrivacyPage() {
  return (
    <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
      <Document />
    </Suspense>
  );
}
