'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentProps } from 'react';

/**
 * Header link. With cacheComponents, a client-side navigation to the page you are already on keeps
 * that page's state (Activity), so e.g. "Criar conta" on the sign-up page still showing "check your
 * e-mail" did nothing. Clicking the current page's link reloads it, as a plain <a> would: a fresh,
 * empty page. Every other click stays a normal client-side navigation.
 */
export function NavLink({
  href,
  onNavigate,
  ...props
}: ComponentProps<typeof Link> & { href: string }) {
  const pathname = usePathname();
  return (
    <Link
      href={href}
      aria-current={pathname === href ? 'page' : undefined}
      onNavigate={(event) => {
        onNavigate?.(event);
        if (pathname === href) {
          event.preventDefault();
          window.location.assign(href);
        }
      }}
      {...props}
    />
  );
}
