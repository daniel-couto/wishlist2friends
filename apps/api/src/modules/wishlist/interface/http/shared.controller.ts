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
  type ReportRequest,
  type ReserveRequest,
  type SharedWishlist,
} from '@w2f/contracts';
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
import { toSharedWishlistDto } from './mappers.js';
import { Moderation } from '../../application/moderation.js';
import { reportLimiter, tooManyReports } from './report-limiter.js';
import { toProblem } from './problems.js';

const uuid = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

/** Friend endpoints addressed by the unguessable share token. */
@Controller('v1/shared/:token')
export class SharedWishlistController {
  constructor(
    private readonly queries: WishlistQueries,
    private readonly reservations: ReservationCommands,
    private readonly moderation: Moderation,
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
    const r = await this.queries.getView({ kind: 'link', token }, user?.id ?? null);
    if (!r.ok) throw toProblem(r.error);
    // Reservation numbers change per viewer: never cache in shared caches.
    void reply.header('cache-control', 'private, no-store');
    if (!r.value.wishlist.snapshot().allowIndexing) {
      void reply.header('x-robots-tag', 'noindex, nofollow');
    }
    return toSharedWishlistDto(r.value, this.signer);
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
    const r = await this.reservations.reserve(
      { kind: 'link', token },
      itemId,
      user.id,
      body.quantity,
    );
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
    const r = await this.reservations.cancel({ kind: 'link', token }, itemId, user.id);
    if (!r.ok) throw toProblem(r.error);
  }

  @Post('report')
  @UseGuards(AuthGuard)
  @HttpCode(204)
  async report(
    @Param('token') token: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(ReportRequestSchema)) body: ReportRequest,
  ): Promise<void> {
    if (!TOKEN.test(token)) throw toProblem({ kind: 'not_found' });
    if (!reportLimiter.hit(user.id)) throw tooManyReports();
    const r = await this.moderation.report(
      { kind: 'link', token },
      user.id,
      body.reason,
      body.details ?? null,
    );
    if (!r.ok) throw toProblem(r.error);
  }
}
