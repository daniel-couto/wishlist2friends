import Link from 'next/link';
import { FeedbackLink } from '@/components/feedback/feedback-link';
import { t } from '@/i18n';

const footerLink = 'underline-offset-4 hover:underline';

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <nav
        aria-label={t.legal.footer.label}
        className="mx-auto flex max-w-4xl flex-wrap gap-x-5 gap-y-2 px-4 py-6 text-sm text-muted"
      >
        <FeedbackLink className={`${footerLink} font-semibold text-foreground`}>
          {t.feedback.footer}
        </FeedbackLink>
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
        {/* Endosso da desenvolvedora (kit DC Works em docs/brand/dc-works): discreto, sem trocar a marca do app. */}
        <p className="flex items-center gap-1.5 sm:ml-auto">
          <span>{t.legal.footer.developedBy}</span>
          <picture>
            <source
              srcSet="/brand/dcworks-monogram-on-dark.png"
              media="(prefers-color-scheme: dark)"
            />
            <img
              src="/brand/dcworks-monogram-on-light.png"
              alt=""
              width={26}
              height={14}
              className="h-3.5 w-auto"
            />
          </picture>
          <span className="font-semibold">{t.legal.footer.developerName}</span>
        </p>
      </nav>
    </footer>
  );
}
