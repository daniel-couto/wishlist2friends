import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  AcceptInviteResponseSchema,
  FriendInvite,
  FriendList,
  InvitePreview,
} from '@w2f/contracts';
import type { z } from 'zod';
import { FixedWindowLimiter } from '../../../../shared/http/fixed-window-limiter.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { Friendships, type SocialError } from '../../application/friendships.js';

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

function toProblem(error: SocialError): ProblemException {
  switch (error.kind) {
    case 'not_found':
      return new ProblemException({
        type: 'not_found',
        title: 'Convite não encontrado',
        status: 404,
      });
    case 'invite_expired':
      return ProblemException.conflict('invite_expired', 'Este convite expirou');
    case 'invite_used':
      return ProblemException.conflict('invite_used', 'Este convite já foi usado');
    case 'own_invite':
      return ProblemException.conflict('own_invite', 'Este convite é seu');
    case 'you_blocked':
      return ProblemException.conflict('you_blocked', 'Você bloqueou esta pessoa');
  }
}

@Controller('v1/friends')
@UseGuards(AuthGuard)
export class FriendsController {
  /** Invites per user per day (prompt §8: rate limit invitations). */
  private readonly inviteLimiter = new FixedWindowLimiter(20, 24 * 60 * 60 * 1000);

  constructor(private readonly friendships: Friendships) {}

  @Get()
  async list(@User() user: CurrentUser): Promise<FriendList> {
    const friends = await this.friendships.list(user.id);
    return {
      items: friends.map((f) => ({ userId: f.userId, name: f.name, since: f.since.toISOString() })),
    };
  }

  @Post('invites')
  @HttpCode(201)
  async invite(@User() user: CurrentUser): Promise<FriendInvite> {
    if (!this.inviteLimiter.hit(user.id)) {
      throw new ProblemException({
        type: 'too_many_requests',
        title: 'Muitos convites hoje. Tente amanhã.',
        status: 429,
      });
    }
    const invite = await this.friendships.createInvite(user.id);
    return { token: invite.token, expiresAt: invite.expiresAt.toISOString() };
  }

  @Get('invites/:token')
  async preview(@Param('token') token: string, @User() user: CurrentUser): Promise<InvitePreview> {
    if (!TOKEN.test(token)) throw toProblem({ kind: 'not_found' });
    const r = await this.friendships.preview(token, user.id);
    if (!r.ok) throw toProblem(r.error);
    return { ...r.value, expiresAt: r.value.expiresAt.toISOString() };
  }

  @Post('invites/:token/accept')
  @HttpCode(200)
  async accept(
    @Param('token') token: string,
    @User() user: CurrentUser,
  ): Promise<z.infer<typeof AcceptInviteResponseSchema>> {
    if (!TOKEN.test(token)) throw toProblem({ kind: 'not_found' });
    const r = await this.friendships.accept(token, user.id);
    if (!r.ok) throw toProblem(r.error);
    return r.value;
  }

  @Delete(':userId')
  @HttpCode(204)
  async remove(
    @Param('userId', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    friendId: string,
    @User() user: CurrentUser,
  ): Promise<void> {
    await this.friendships.remove(user.id, friendId);
  }
}
