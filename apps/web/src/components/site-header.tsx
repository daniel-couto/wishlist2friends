import Link from 'next/link';
import { Suspense } from 'react';
import { FriendRequestListSchema } from '@w2f/contracts';
import { serverGet } from '@/lib/server-api';
import { getCurrentUser } from '@/lib/session';
import { t } from '@/i18n';
import { NavLink } from './nav-link';
import { SignOutButton } from './sign-out-button';

const navBase = 'rounded-md px-2 py-2 sm:px-3 text-sm font-medium';
const navLink = `${navBase} hover:bg-surface`;
// Its own hover: combined with navLink, `hover:bg-surface` and `hover:bg-accent` conflict and
// Tailwind's stylesheet order (not class order) picked the white one.
const navCta = `${navBase} bg-accent text-accent-foreground hover:opacity-90`;

async function UserNav() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <>
        <NavLink href="/entrar" className={navLink}>
          {t.nav.signIn}
        </NavLink>
        <NavLink href="/criar-conta" className={navCta}>
          {t.nav.signUp}
        </NavLink>
      </>
    );
  }
  const requests = await serverGet('/v1/friends/requests', FriendRequestListSchema, {
    onUnauthorized: 'null',
  });
  const waiting = requests?.items.length ?? 0;
  return (
    <>
      <NavLink href="/listas" className={navLink}>
        {t.nav.myLists}
      </NavLink>
      <NavLink href="/amigos" className={navLink}>
        {t.nav.friends}
        {waiting > 0 ? (
          <>
            <span
              aria-hidden="true"
              className="ml-1 inline-block min-w-5 rounded-full bg-accent px-1.5 text-center text-xs leading-5 font-semibold text-accent-foreground"
            >
              {waiting}
            </span>
            <span className="sr-only">{t.friendRequests.navBadge(waiting)}</span>
          </>
        ) : null}
      </NavLink>
      <NavLink href="/presentear/reservas" className={navLink}>
        {t.nav.give}
      </NavLink>
      <NavLink href="/conta" className={navLink}>
        {t.nav.account}
      </NavLink>
      <SignOutButton />
    </>
  );
}

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link
          href="/"
          aria-label={t.app.name}
          className="flex items-center gap-2 text-lg font-semibold tracking-tight"
        >
          {/* Decorative: the link's accessible name comes from aria-label. */}
          <img
            src="/icons/wish2friends-mark.svg"
            alt=""
            width={32}
            height={32}
            className="size-8"
          />
          <span aria-hidden="true">
            Wish<span className="text-accent">2</span>Friends
          </span>
        </Link>
        <nav aria-label="Principal" className="flex flex-wrap items-center gap-1">
          <Suspense fallback={<span className="px-3 text-sm text-muted">{t.app.loading}</span>}>
            <UserNav />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
