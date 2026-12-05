import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { t } from '@/i18n';

export default function NotFound() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t.errors.notFoundTitle}</h1>
      <p className="text-muted">{t.errors.notFoundBody}</p>
      <Link href="/" className={buttonClass('secondary')}>
        {t.errors.backHome}
      </Link>
    </div>
  );
}
