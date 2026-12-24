import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  SetPurchasedRequestSchema,
  type MyReservation as MyReservationDto,
  type MyReservationList,
  type SetPurchasedRequest,
} from '@w2f/contracts';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { IMAGE_SIGNER, type ImageUrlSigner } from '../../../../shared/net/image-signer.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { MyReservations } from '../../application/my-reservations.js';
import type { MyReservation } from '../../application/ports/repositories.js';
import { toProblem } from './problems.js';

const uuid = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });

/** The signed-in person's own reservations, across every list (ADR-0046). */
@Controller('v1/reservations')
@UseGuards(AuthGuard)
export class MyReservationsController {
  constructor(
    private readonly mine: MyReservations,
    @Inject(IMAGE_SIGNER) private readonly signer: ImageUrlSigner,
  ) {}

  @Get()
  @Header('cache-control', 'private, no-store')
  async list(@User() user: CurrentUser): Promise<MyReservationList> {
    const { items, removed } = await this.mine.list(user.id);
    return {
      items: items.map((r) => toDto(r, this.signer)),
      removed: removed.map((r) => ({ ...r, removedAt: r.removedAt.toISOString() })),
    };
  }

  @Put(':itemId/purchased')
  @HttpCode(204)
  async setPurchased(
    @Param('itemId', uuid) itemId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(SetPurchasedRequestSchema)) body: SetPurchasedRequest,
  ): Promise<void> {
    const r = await this.mine.setPurchased(user.id, itemId, body.purchased);
    if (!r.ok) throw toProblem(r.error);
  }

  @Delete(':itemId')
  @HttpCode(204)
  async cancel(@Param('itemId', uuid) itemId: string, @User() user: CurrentUser): Promise<void> {
    const r = await this.mine.cancel(user.id, itemId);
    if (!r.ok) throw toProblem(r.error);
  }

  @Delete('removed/:id')
  @HttpCode(204)
  async dismissRemoved(@Param('id', uuid) id: string, @User() user: CurrentUser): Promise<void> {
    const r = await this.mine.dismissRemoved(user.id, id);
    if (!r.ok) throw toProblem(r.error);
  }
}

function toDto(r: MyReservation, signer: ImageUrlSigner): MyReservationDto {
  const s = r.item.snapshot();
  return {
    itemId: s.id,
    ownerName: r.ownerName,
    quantity: r.quantity,
    purchasedAt: r.purchasedAt?.toISOString() ?? null,
    reservedAt: r.reservedAt.toISOString(),
    // Nothing about the list or the item once the person lost access to it.
    gift: r.access && {
      title: s.title,
      listTitle: r.listTitle,
      friendWishlistId: r.access.kind === 'friend' ? r.access.wishlistId : null,
      shareToken: r.access.kind === 'link' ? r.access.token : null,
      url: s.url,
      imageProxyUrl: signer.proxyPath(s.imageUrl),
      note: s.note,
      priceCents: s.priceCents,
      currency: s.currency,
      priceSource: s.priceSource,
      priceCapturedAt: s.priceCapturedAt?.toISOString() ?? null,
    },
  };
}
