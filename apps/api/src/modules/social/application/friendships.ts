import { err, ok, type Result } from '@w2f/domain';
import type { Clock, IdGenerator, TokenGenerator } from '../../../shared/kernel/clock.js';
import {
  INVITE_TTL_MS,
  friendPair,
  inviteRefusal,
  type FriendInviteProps,
  type InviteRefusal,
} from '../domain/friend-invite.js';
import type { Friend, FriendBlockRepository, SocialRepository, TokenHasher } from './ports.js';

/** `you_blocked`: the viewer blocked the inviter and has to unblock them first. */
export type Refusal = InviteRefusal | 'you_blocked';
export type SocialError = { readonly kind: 'not_found' } | { readonly kind: Refusal };

export interface InvitePreview {
  inviterName: string;
  /**
   * The inviter's e-mail (confirmed at sign-up). Names are free text, so the e-mail is what lets the
   * invitee check that the invite really comes from who they think. Only signed-in people holding
   * the single-use link see it, and only while they can still accept it; the invite screen says so.
   */
  inviterEmail: string | null;
  expiresAt: Date;
  /** Why the viewer could not accept it, if they could not. */
  refusal: Refusal | null;
  alreadyFriends: boolean;
}

export class Friendships {
  constructor(
    private readonly repo: SocialRepository,
    private readonly blocks: FriendBlockRepository,
    private readonly hasher: TokenHasher,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly tokens: TokenGenerator,
  ) {}

  async createInvite(inviterId: string): Promise<{ token: string; expiresAt: Date }> {
    const now = this.clock.now();
    const token = this.tokens.next();
    const expiresAt = new Date(now.getTime() + INVITE_TTL_MS);
    await this.repo.saveInvite({
      id: this.ids.next(),
      inviterId,
      tokenHash: this.hasher.hash(token),
      createdAt: now,
      expiresAt,
      acceptedBy: null,
      acceptedAt: null,
    });
    return { token, expiresAt };
  }

  async preview(token: string, viewerId: string): Promise<Result<InvitePreview, SocialError>> {
    const invite = await this.findInvite(token, viewerId);
    if (!invite) return err({ kind: 'not_found' });
    const inviter = await this.repo.inviterIdentity(invite.inviterId);
    const alreadyFriends =
      invite.inviterId !== viewerId &&
      (await this.repo.areFriends(friendPair(invite.inviterId, viewerId)));
    const refusal = alreadyFriends ? null : await this.refusalFor(invite, viewerId);
    return ok({
      inviterName: inviter?.name ?? '',
      inviterEmail: refusal || alreadyFriends ? null : (inviter?.email ?? null),
      expiresAt: invite.expiresAt,
      refusal,
      alreadyFriends,
    });
  }

  async accept(token: string, userId: string): Promise<Result<{ friendId: string }, SocialError>> {
    const invite = await this.findInvite(token, userId);
    if (!invite) return err({ kind: 'not_found' });
    const pair = friendPair(invite.inviterId, userId);
    if (invite.inviterId !== userId && (await this.repo.areFriends(pair))) {
      return ok({ friendId: invite.inviterId });
    }
    const refusal = await this.refusalFor(invite, userId);
    if (refusal) return err({ kind: refusal });
    const accepted = await this.repo.acceptInvite(invite.id, pair, userId, this.clock.now());
    return accepted ? ok({ friendId: invite.inviterId }) : err({ kind: 'not_found' });
  }

  list(userId: string): Promise<Friend[]> {
    return this.repo.listFriends(userId);
  }

  async remove(userId: string, friendId: string): Promise<void> {
    await this.repo.removeFriendship(friendPair(userId, friendId));
  }

  areFriends(a: string, b: string): Promise<boolean> {
    return a === b ? Promise.resolve(false) : this.repo.areFriends(friendPair(a, b));
  }

  /** To someone the inviter blocked, the invite does not exist. */
  private async findInvite(token: string, viewerId: string): Promise<FriendInviteProps | null> {
    const invite = await this.repo.findInviteByTokenHash(this.hasher.hash(token));
    if (!invite || (await this.blocks.hasBlocked(invite.inviterId, viewerId))) return null;
    return invite;
  }

  private async refusalFor(invite: FriendInviteProps, viewerId: string): Promise<Refusal | null> {
    if (await this.blocks.hasBlocked(viewerId, invite.inviterId)) return 'you_blocked';
    return inviteRefusal(invite, viewerId, this.clock.now());
  }
}
