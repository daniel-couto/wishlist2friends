import type { Metadata } from 'next';
import { FeedbackInbox } from '@/components/feedback/feedback-inbox';
import { t } from '@/i18n';

export const metadata: Metadata = {
  title: t.feedbackAdmin.title,
  robots: { index: false, follow: false },
};

/** Maintainer-only: everything it shows comes from /v1/admin, which needs ADMIN_TOKEN. */
export default function FeedbackAdminPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.feedbackAdmin.title}</h1>
      <FeedbackInbox />
    </div>
  );
}
