import { err, ok, type Result } from '@w2f/domain';
import type { Clock, IdGenerator, TokenGenerator } from '../../../shared/kernel/clock.js';
import { friendPair } from '../domain/friend-invite.js';
import {
  MAX_PENDING_REQUESTS,
  REQUEST_LINK_TTL_MS,
  REQUEST_TTL_MS,
  type FriendRequestLink,
  type RequestLinkState,
} from '../domain/friend-request.js';
import type {
  FriendBlockRepository,
  FriendRequestRepository,
  PendingRequest,
  SocialRepository,
} from './ports.js';

export type FriendRequestError =
  | { readonly kind: 'not_found' }
  | { readonly kind: 'own_link' }
  | { readonly kind: 'you_blocked' }
  | { readonly kind: 'requests_full' };

export interface RequestLinkPreview {
  /** Name only: the link is meant for groups, so it must not reveal the owner's e-mail. */
  ownerName: string;
  state: RequestLinkState;
}

export class FriendRequests {
  constructor(
    private readonly requests: FriendRequestRepository,
    private readonly social: SocialRepository,
    private readonly blocks: FriendBlockRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly tokens: TokenGenerator,
  ) {}

  myLink(ownerId: string): Promise<FriendRequestLink | null> {
    return this.requests.findLinkByOwner(ownerId, this.clock.now());
  }

  /** One link per person: creating another one stops the previous one. */
  async createLink(ownerId: string): Promise<FriendRequestLink> {
    const now = this.clock.now();
    const link: FriendRequestLink = {
      ownerId,
      token: this.tokens.next(),
      createdAt: now,
      expiresAt: new Date(now.getTime() + REQUEST_LINK_TTL_MS),
    };
    await this.requests.replaceLink(link);
    return link;
  }

  /** Requests already received keep waiting for an answer. */
  turnOffLink(ownerId: string): Promise<void> {
    return this.requests.deleteLink(ownerId);
  }

  async preview(
    token: string,
    viewerId: string,
  ): Promise<Result<RequestLinkPreview, FriendRequestError>> {
    const link = await this.requests.findLinkByToken(token, this.clock.now());
    if (!link) return err({ kind: 'not_found' });
    const owner = await this.social.inviterIdentity(link.ownerId);
    return ok({ ownerName: owner?.name ?? '', state: await this.stateFor(link, viewerId) });
  }

  async ask(
    token: string,
    requesterId: string,
  ): Promise<Result<{ state: 'requested' | 'already_friends' }, FriendRequestError>> {
    const now = this.clock.now();
    const link = await this.requests.findLinkByToken(token, now);
    if (!link) return err({ kind: 'not_found' });
    const state = await this.stateFor(link, requesterId);
    if (state === 'own_link' || state === 'you_blocked') return err({ kind: state });
    if (state !== 'can_request') return ok({ state });
    const outcome = await this.requests.addRequest(
      token,
      {
        id: this.ids.next(),
        recipientId: link.ownerId,
        requesterId,
        createdAt: now,
        expiresAt: new Date(now.getTime() + REQUEST_TTL_MS),
      },
      MAX_PENDING_REQUESTS,
    );
    if (outcome === 'link_gone') return err({ kind: 'not_found' });
    if (outcome === 'you_blocked') return err({ kind: 'you_blocked' });
    if (outcome === 'full') return err({ kind: 'requests_full' });
    return ok({ state: 'requested' });
  }

  pending(recipientId: string): Promise<PendingRequest[]> {
    return this.requests.listPending(recipientId, this.clock.now());
  }

  async approve(
    recipientId: string,
    requestId: string,
  ): Promise<Result<{ friendId: string }, FriendRequestError>> {
    const friendId = await this.requests.approve(requestId, recipientId, this.clock.now());
    return friendId ? ok({ friendId }) : err({ kind: 'not_found' });
  }

  async decline(recipientId: string, requestId: string): Promise<Result<null, FriendRequestError>> {
    return (await this.requests.decline(requestId, recipientId, this.clock.now()))
      ? ok(null)
      : err({ kind: 'not_found' });
  }

  private async stateFor(link: FriendRequestLink, viewerId: string): Promise<RequestLinkState> {
    if (link.ownerId === viewerId) return 'own_link';
    if (await this.social.areFriends(friendPair(link.ownerId, viewerId))) return 'already_friends';
    if (await this.blocks.hasBlocked(viewerId, link.ownerId)) return 'you_blocked';
    const asked = await this.requests.hasRequest(link.ownerId, viewerId, this.clock.now());
    return asked ? 'requested' : 'can_request';
  }
}
