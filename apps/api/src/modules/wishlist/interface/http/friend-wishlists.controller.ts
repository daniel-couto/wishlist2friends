import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ReportRequestSchema,
  ReserveRequestSchema,
  type FriendWishlists,
  type ReportRequest,
  type ReserveRequest,
  type SharedWishlist,
} from '@w2f/contracts';
import type { FastifyReply } from 'fastify';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { IMAGE_SIGNER, type ImageUrlSigner } from '../../../../shared/net/image-signer.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { Moderation } from '../../application/moderation.js';
import { ReservationCommands } from '../../application/reservation-commands.js';
import { WishlistQueries } from '../../application/wishlist-queries.js';
import { toSharedWishlistDto } from './mappers.js';
import { toProblem } from './problems.js';
import { reportLimiter, tooManyReports } from './report-limiter.js';

const uuid = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });

/** Lists reached through friendship instead of a share link (prompt §1.7). */
@Controller('v1')
@UseGuards(AuthGuard)
export class FriendWishlistsController {
  constructor(
    private readonly queries: WishlistQueries,
    private readonly reservations: ReservationCommands,
    private readonly moderation: Moderation,
    @Inject(IMAGE_SIGNER) private readonly signer: ImageUrlSigner,
  ) {}

  @Get('friends/:userId/wishlists')
  async listOfFriend(
    @Param('userId', uuid) friendId: string,
    @User() user: CurrentUser,
  ): Promise<FriendWishlists> {
    const r = await this.queries.listFriendLists(user.id, friendId);
    if (!r.ok) throw toProblem(r.error);
    return {
      ownerName: r.value.ownerName,
      items: r.value.lists.map(({ wishlist, itemCount }) => {
        const s = wishlist.snapshot();
        return {
          id: s.id,
          title: s.title,
          description: s.description,
          itemCount,
          updatedAt: s.updatedAt.toISOString(),
        };
      }),
    };
  }

  @Get('friend-wishlists/:id')
  async view(
    @Param('id', uuid) wishlistId: string,
    @User() user: CurrentUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<SharedWishlist> {
    const r = await this.queries.getView(
      { kind: 'friend', wishlistId, viewerId: user.id },
      user.id,
    );
    if (!r.ok) throw toProblem(r.error);
    void reply.header('cache-control', 'private, no-store');
    void reply.header('x-robots-tag', 'noindex, nofollow');
    return toSharedWishlistDto(r.value, this.signer);
  }

  @Put('friend-wishlists/:id/items/:itemId/reservation')
  @HttpCode(204)
  async reserve(
    @Param('id', uuid) wishlistId: string,
    @Param('itemId', uuid) itemId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(ReserveRequestSchema)) body: ReserveRequest,
  ): Promise<void> {
    const access = { kind: 'friend', wishlistId, viewerId: user.id } as const;
    const r = await this.reservations.reserve(access, itemId, user.id, body.quantity);
    if (!r.ok) throw toProblem(r.error);
  }

  @Delete('friend-wishlists/:id/items/:itemId/reservation')
  @HttpCode(204)
  async cancel(
    @Param('id', uuid) wishlistId: string,
    @Param('itemId', uuid) itemId: string,
    @User() user: CurrentUser,
  ): Promise<void> {
    const access = { kind: 'friend', wishlistId, viewerId: user.id } as const;
    const r = await this.reservations.cancel(access, itemId, user.id);
    if (!r.ok) throw toProblem(r.error);
  }

  @Post('friend-wishlists/:id/report')
  @HttpCode(204)
  async report(
    @Param('id', uuid) wishlistId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(ReportRequestSchema)) body: ReportRequest,
  ): Promise<void> {
    if (!reportLimiter.hit(user.id)) throw tooManyReports();
    const r = await this.moderation.report(
      { kind: 'friend', wishlistId, viewerId: user.id },
      user.id,
      body.reason,
      body.details ?? null,
    );
    if (!r.ok) throw toProblem(r.error);
  }
}
