import Link from 'next/link';
import { Suspense } from 'react';
import { getCurrentUser } from '@/lib/session';
import { t } from '@/i18n';
import { SignOutButton } from './sign-out-button';

const navLink = 'rounded-md px-3 py-2 text-sm font-medium hover:bg-surface';

async function UserNav() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <>
        <Link href="/entrar" className={navLink}>
          {t.nav.signIn}
        </Link>
        <Link
          href="/criar-conta"
          className={`${navLink} bg-accent text-accent-foreground hover:bg-accent hover:opacity-90`}
        >
          {t.nav.signUp}
        </Link>
      </>
    );
  }
  return (
    <>
      <Link href="/listas" className={navLink}>
        {t.nav.myLists}
      </Link>
      <Link href="/amigos" className={navLink}>
        {t.nav.friends}
      </Link>
      <Link href="/conta" className={navLink}>
        {t.nav.account}
      </Link>
      <SignOutButton />
    </>
  );
}

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="text-lg font-bold text-accent">
          {t.app.name}
        </Link>
        <nav aria-label="Principal" className="flex items-center gap-1">
          <Suspense fallback={<span className="px-3 text-sm text-muted">{t.app.loading}</span>}>
            <UserNav />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
