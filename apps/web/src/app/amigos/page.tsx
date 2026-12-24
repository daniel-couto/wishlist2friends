import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import {
  BlockedPersonListSchema,
  FriendListSchema,
  FriendRequestListSchema,
  MyFriendRequestLinkSchema,
} from '@w2f/contracts';
import { BlockPerson } from '@/components/friends/block-person';
import { BlockedPeople } from '@/components/friends/blocked-people';
import { FriendRequestInbox } from '@/components/friends/friend-request-inbox';
import { FriendRequestLinkManager } from '@/components/friends/friend-request-link-manager';
import { InviteCreator } from '@/components/friends/invite-creator';
import { RemoveFriend } from '@/components/friends/remove-friend';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { publicBaseUrl } from '@/lib/public-url';
import { serverGet } from '@/lib/server-api';
import { formatDate, t } from '@/i18n';

export const metadata: Metadata = { title: t.friends.title };

async function Friends() {
  const options = { returnTo: '/amigos' };
  const [friends, requests, myLink, blocks, baseUrl] = await Promise.all([
    serverGet('/v1/friends', FriendListSchema, options),
    serverGet('/v1/friends/requests', FriendRequestListSchema, options),
    serverGet('/v1/friends/request-link', MyFriendRequestLinkSchema, options),
    serverGet('/v1/friends/blocks', BlockedPersonListSchema, options),
    publicBaseUrl(),
  ]);
  if (!friends || !requests || !myLink || !blocks) return null;
  return (
    <>
      <FriendRequestInbox requests={requests.items} />
      {friends.items.length === 0 ? (
        <p className="text-muted">{t.friends.empty}</p>
      ) : (
        <ul className="space-y-3" aria-label={t.friends.title}>
          {friends.items.map((f) => (
            <li
              key={f.userId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-4"
            >
              <div>
                <p className="font-semibold">{f.name}</p>
                <p className="text-sm text-muted">{t.friends.since(formatDate(f.since))}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Link href={`/amigos/${f.userId}`} className={buttonClass('secondary')}>
                  {t.friends.seeLists}
                  <span className="sr-only">: {f.name}</span>
                </Link>
                <RemoveFriend userId={f.userId} name={f.name} />
                <BlockPerson path={`/v1/friends/${f.userId}/block`} name={f.name} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Card>
        <h2 className="mb-4 text-lg font-semibold">{t.friendRequests.linkTitle}</h2>
        <FriendRequestLinkManager link={myLink.link} publicBaseUrl={baseUrl} />
      </Card>
      <Card>
        <h2 className="mb-4 text-lg font-semibold">{t.friends.inviteTitle}</h2>
        <InviteCreator publicBaseUrl={baseUrl} />
      </Card>
      <BlockedPeople people={blocks.items} />
    </>
  );
}

export default function FriendsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.friends.title}</h1>
      <Suspense fallback={<p className="text-muted">{t.app.loading}</p>}>
        <Friends />
      </Suspense>
    </div>
  );
}
