import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AccountActions } from '@/components/account-actions';
import { LegalDocumentView } from '@/components/legal/legal-document';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { legalContext } from '@/lib/legal';
import { getCurrentUser } from '@/lib/session';
import { t } from '@/i18n';

const summary = t.legal.deleteAccount({ operator: '', contactEmail: '' });

export const metadata: Metadata = {
  title: summary.title,
  description: summary.description,
  robots: { index: true, follow: true },
};

/**
 * Public account deletion page: the web resource Google Play asks for (ADR-0029). It works for
 * someone who no longer has the app installed: sign in here, or write from the account's e-mail.
 */
async function Deletion() {
  const [ctx, user] = await Promise.all([legalContext(), getCurrentUser()]);
  return (
    <LegalDocumentView doc={t.legal.deleteAccount(ctx)}>
      <Card>
        {user ? (
          <div className="space-y-4">
            <p>{t.legal.deletion.signedInAction}</p>
            <AccountActions only="delete" />
          </div>
        ) : (
          <div className="space-y-4">
            <Link href="/entrar?next=%2Fexcluir-conta" className={buttonClass('primary')}>
              {t.legal.deletion.signInAction}
            </Link>
            <p className="text-sm text-muted">{t.legal.deletion.noAccess(ctx.contactEmail)}</p>
          </div>
        )}
      </Card>
    </LegalDocumentView>
  );
}

export default function DeleteAccountPage() {
  return (
    <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
      <Deletion />
    </Suspense>
  );
}
