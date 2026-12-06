import Link from 'next/link';
import { t } from '@/i18n';

const footerLink = 'underline-offset-4 hover:underline';

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <nav
        aria-label={t.legal.footer.label}
        className="mx-auto flex max-w-4xl flex-wrap gap-x-5 gap-y-2 px-4 py-6 text-sm text-muted"
      >
        <Link href="/privacidade" className={footerLink}>
          {t.legal.footer.privacy}
        </Link>
        <Link href="/termos" className={footerLink}>
          {t.legal.footer.terms}
        </Link>
        <Link href="/seguranca" className={footerLink}>
          {t.safety.footer}
        </Link>
        <Link href="/excluir-conta" className={footerLink}>
          {t.legal.footer.deleteAccount}
        </Link>
      </nav>
    </footer>
  );
}
