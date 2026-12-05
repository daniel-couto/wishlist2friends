import type { ReactNode } from 'react';

/** role=alert for errors (announced at once); role=status for confirmations (polite). */
export function Alert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'success' | 'info';
  children: ReactNode;
}) {
  const styles = {
    error: 'border-danger text-danger',
    success: 'border-success text-success',
    info: 'border-border text-foreground',
  }[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border bg-surface px-4 py-3 text-sm ${styles}`}
    >
      {children}
    </div>
  );
}
