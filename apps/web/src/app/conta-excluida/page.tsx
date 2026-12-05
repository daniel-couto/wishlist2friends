import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { t } from '@/i18n';

export default function AccountDeletedPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t.account.deleted}</h1>
      <Link href="/" className={buttonClass('secondary')}>
        {t.errors.backHome}
      </Link>
    </div>
  );
}
