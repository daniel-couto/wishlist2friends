import Link from 'next/link';
import type { PoolView } from '@w2f/contracts';
import { buttonClass } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { formatDateTime, formatMoney, t } from '@/i18n';
import {
  CopyPixCode,
  DeclareContribution,
  OpenSafetyBriefing,
  WithdrawContribution,
} from './friend-pool-actions';
import { PixQr } from './pix-qr';
import { PoolProgress } from './progress';

/** Pool box on a friend's view of an item (link or friendship). */
export function FriendPool({
  pool,
  contributionsPath,
  signedIn,
  returnTo,
  viewerIsOwner,
}: {
  pool: PoolView;
  contributionsPath: string;
  signedIn: boolean;
  returnTo: string;
  viewerIsOwner: boolean;
}) {
  const open = pool.status === 'open';
  const lock = viewerIsOwner ? null : pool.paymentLock;
  return (
    <section
      aria-label={t.pool.title}
      className="space-y-3 rounded-lg border border-border bg-background p-3"
    >
      <h3 className="font-semibold">
        {t.pool.title}
        {open ? null : (
          <span className="ml-2 text-sm font-normal text-muted">({t.pool.closed})</span>
        )}
      </h3>
      <PoolProgress {...pool} />
      {lock === 'sign_in' ? (
        <p className="text-sm">{t.pool.lockSignIn}</p>
      ) : lock === 'friends_only' ? (
        <p className="text-sm">{t.pool.lockFriendsOnly(pool.ownerName)}</p>
      ) : lock === 'safety_briefing' ? (
        open ? (
          <div className="space-y-2">
            <p className="text-sm">{t.pool.lockBriefing}</p>
            <OpenSafetyBriefing />
          </div>
        ) : null
      ) : pool.payment ? (
        <>
          {pool.payment.recentlyChanged && pool.payment.keyChangedAt ? (
            <Alert tone="error">
              {t.pool.recentlyChanged(pool.ownerName, formatDateTime(pool.payment.keyChangedAt))}
            </Alert>
          ) : null}
          <p className="text-sm text-muted">{t.pool.disclaimer(pool.ownerName)}</p>
          {open ? (
            <div className="flex flex-wrap items-start gap-4">
              <PixQr payload={pool.payment.brCode} />
              <dl className="min-w-0 flex-1 space-y-1 text-sm">
                <dt className="text-muted">
                  {t.pool.pixKey(t.pix.keyTypes[pool.payment.keyType] ?? '')}
                </dt>
                <dd className="font-mono break-all">{pool.payment.key}</dd>
                <dt className="pt-1 text-muted">{t.pool.beneficiary}</dt>
                <dd>{pool.payment.beneficiaryName}</dd>
                <dd className="pt-2">
                  <CopyPixCode code={pool.payment.brCode} />
                </dd>
              </dl>
            </div>
          ) : null}
        </>
      ) : (
        <p className="text-sm">{t.pool.noPix}</p>
      )}
      {pool.myContributions.length > 0 ? (
        <div className="space-y-1">
          <h4 className="text-sm font-semibold">{t.pool.mine}</h4>
          <ul className="space-y-1 text-sm">
            {pool.myContributions.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2">
                <span>
                  {formatMoney(c.amountCents, 'BRL')} · {t.pool.status[c.status]}
                </span>
                {c.status !== 'confirmed' ? (
                  <WithdrawContribution path={`/v1/pools/${pool.id}/contributions/${c.id}`} />
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {open && !viewerIsOwner && (lock === null || lock === 'sign_in') ? (
        signedIn ? (
          <DeclareContribution path={contributionsPath} />
        ) : (
          <Link
            href={`/entrar?next=${encodeURIComponent(returnTo)}`}
            className={buttonClass('secondary')}
          >
            {t.pool.signIn}
          </Link>
        )
      ) : null}
    </section>
  );
}
