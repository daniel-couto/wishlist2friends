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
import type { BlockedPersonList } from '@w2f/contracts';
import { ProblemException } from '../../../../shared/http/problem.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { FriendBlocks } from '../../application/friend-blocks.js';

const uuid = new ParseUUIDPipe({ errorHttpStatusCode: 404 });

const notFound = () =>
  new ProblemException({ type: 'not_found', title: 'Pessoa não encontrada', status: 404 });

/** Blocking friends and people who ask for friendship (ADR-0052). */
@Controller('v1/friends')
@UseGuards(AuthGuard)
export class FriendBlocksController {
  constructor(private readonly blocks: FriendBlocks) {}

  @Get('blocks')
  async list(@User() user: CurrentUser): Promise<BlockedPersonList> {
    const items = await this.blocks.list(user.id);
    return { items: items.map((p) => ({ ...p, blockedAt: p.blockedAt.toISOString() })) };
  }

  @Post(':userId/block')
  @HttpCode(204)
  async blockFriend(
    @Param('userId', uuid) friendId: string,
    @User() user: CurrentUser,
  ): Promise<void> {
    const r = await this.blocks.blockFriend(user.id, friendId);
    if (!r.ok) throw notFound();
  }

  @Post('requests/:id/block')
  @HttpCode(204)
  async blockRequester(@Param('id', uuid) id: string, @User() user: CurrentUser): Promise<void> {
    const r = await this.blocks.blockRequester(user.id, id);
    if (!r.ok) throw notFound();
  }

  @Delete('blocks/:userId')
  @HttpCode(204)
  async unblock(
    @Param('userId', uuid) blockedId: string,
    @User() user: CurrentUser,
  ): Promise<void> {
    await this.blocks.unblock(user.id, blockedId);
  }
}
