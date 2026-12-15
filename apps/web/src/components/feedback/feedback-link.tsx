'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';

interface Props {
  className?: string;
  children: string;
}

function WithOrigin({ className, children }: Props) {
  const pathname = usePathname();
  const from = pathname && pathname !== '/feedback' ? pathname : undefined;
  return (
    <Link
      href={{ pathname: '/feedback', query: from ? { de: from } : {} }}
      className={className}
      prefetch={false}
    >
      {children}
    </Link>
  );
}

/**
 * Opens the feedback form remembering where the person was (the api keeps only the first
 * segment, e.g. "/listas"). The pathname is only known at request time, hence the Suspense
 * boundary with a plain link as the prerendered fallback.
 */
export function FeedbackLink(props: Props) {
  return (
    <Suspense
      fallback={
        <Link href="/feedback" className={props.className} prefetch={false}>
          {props.children}
        </Link>
      }
    >
      <WithOrigin {...props} />
    </Suspense>
  );
}
