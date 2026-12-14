'use client';

import { FeedbackLink } from '@/components/feedback/feedback-link';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n';

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="space-y-4" role="alert">
      <h1 className="text-2xl font-bold">{t.errors.generic}</h1>
      <Button onClick={reset}>Tentar de novo</Button>
      <p>
        <FeedbackLink className="font-semibold underline">{t.feedback.errorLink}</FeedbackLink>
      </p>
    </div>
  );
}
