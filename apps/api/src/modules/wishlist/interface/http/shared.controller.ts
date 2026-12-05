import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Put,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ReserveRequestSchema, type ReserveRequest, type SharedWishlist } from '@w2f/contracts';
import type { FastifyReply } from 'fastify';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { IMAGE_SIGNER, type ImageUrlSigner } from '../../../../shared/net/image-signer.js';
import {
  AuthGuard,
  OptionalAuthGuard,
  User,
  type CurrentUser,
} from '../../../identity/interface/http/auth.guard.js';
import { ReservationCommands } from '../../application/reservation-commands.js';
import { WishlistQueries } from '../../application/wishlist-queries.js';
import { toSharedItemDto } from './mappers.js';
import { toProblem } from './problems.js';

const uuid = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

/** Friend endpoints addressed by the unguessable share token. */
@Controller('v1/shared/:token')
export class SharedWishlistController {
  constructor(
    private readonly queries: WishlistQueries,
    private readonly reservations: ReservationCommands,
    @Inject(IMAGE_SIGNER) private readonly signer: ImageUrlSigner,
  ) {}

  @Get()
  @UseGuards(OptionalAuthGuard)
  async view(
    @Param('token') token: string,
    @User() user: CurrentUser | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<SharedWishlist> {
    if (!TOKEN.test(token)) throw toProblem({ kind: 'not_found' });
    const r = await this.queries.getShared(token, user?.id ?? null);
    if (!r.ok) throw toProblem(r.error);
    const s = r.value.wishlist.snapshot();
    // Reservation numbers change per viewer: never cache in shared caches.
    void reply.header('cache-control', 'private, no-store');
    if (!s.allowIndexing) void reply.header('x-robots-tag', 'noindex, nofollow');
    return {
      title: s.title,
      description: s.description,
      ownerName: r.value.ownerName,
      allowIndexing: s.allowIndexing,
      viewerIsOwner: r.value.viewerIsOwner,
      items: r.value.items.map((x) =>
        toSharedItemDto(x.item, this.signer, x.reservedQuantity, x.myReservedQuantity, x.offers),
      ),
    };
  }

  @Put('items/:itemId/reservation')
  @UseGuards(AuthGuard)
  @HttpCode(204)
  async reserve(
    @Param('token') token: string,
    @Param('itemId', uuid) itemId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(ReserveRequestSchema)) body: ReserveRequest,
  ): Promise<void> {
    if (!TOKEN.test(token)) throw toProblem({ kind: 'not_found' });
    const r = await this.reservations.reserve(token, itemId, user.id, body.quantity);
    if (!r.ok) throw toProblem(r.error);
  }

  @Delete('items/:itemId/reservation')
  @UseGuards(AuthGuard)
  @HttpCode(204)
  async cancel(
    @Param('token') token: string,
    @Param('itemId', uuid) itemId: string,
    @User() user: CurrentUser,
  ): Promise<void> {
    if (!TOKEN.test(token)) throw toProblem({ kind: 'not_found' });
    const r = await this.reservations.cancel(token, itemId, user.id);
    if (!r.ok) throw toProblem(r.error);
  }
}
