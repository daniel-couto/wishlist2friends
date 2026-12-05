import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  AddItemRequestSchema,
  CreateWishlistRequestSchema,
  UpdateItemRequestSchema,
  UpdateWishlistRequestSchema,
  type AddItemRequest,
  type CreateWishlistRequest,
  type UpdateItemRequest,
  type UpdateWishlistRequest,
  type Wishlist as WishlistDto,
  type WishlistDetail,
  type WishlistItem as WishlistItemDto,
  type WishlistList,
} from '@w2f/contracts';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { IMAGE_SIGNER, type ImageUrlSigner } from '../../../../shared/net/image-signer.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { WishlistCommands } from '../../application/wishlist-commands.js';
import { WishlistQueries } from '../../application/wishlist-queries.js';
import { toItemDto, toOfferDto, toWishlistDto } from './mappers.js';
import { toProblem } from './problems.js';

const uuid = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });

/** Owner endpoints. Every route requires a session; ownership is checked in the use cases. */
@Controller('v1/wishlists')
@UseGuards(AuthGuard)
export class WishlistsController {
  constructor(
    private readonly commands: WishlistCommands,
    private readonly queries: WishlistQueries,
    @Inject(IMAGE_SIGNER) private readonly signer: ImageUrlSigner,
  ) {}

  @Get()
  async list(@User() user: CurrentUser): Promise<WishlistList> {
    const rows = await this.queries.listMine(user.id);
    return { items: rows.map((r) => toWishlistDto(r.wishlist, r.itemCount)) };
  }

  @Post()
  @HttpCode(201)
  async create(
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(CreateWishlistRequestSchema)) body: CreateWishlistRequest,
  ): Promise<WishlistDto> {
    return toWishlistDto(await this.commands.create(user.id, body), 0);
  }

  @Get(':id')
  async get(@User() user: CurrentUser, @Param('id', uuid) id: string): Promise<WishlistDetail> {
    const r = await this.queries.getMine(user.id, id);
    if (!r.ok) throw toProblem(r.error);
    return {
      wishlist: toWishlistDto(r.value.wishlist, r.value.items.length),
      items: r.value.items.map(({ item, reservedQuantity, offers }) => ({
        ...toItemDto(item, this.signer),
        reservedQuantity,
        offers: offers.map(toOfferDto),
      })),
    };
  }

  @Patch(':id')
  async update(
    @User() user: CurrentUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(UpdateWishlistRequestSchema)) body: UpdateWishlistRequest,
  ): Promise<WishlistDto> {
    const r = await this.commands.update(user.id, id, body);
    if (!r.ok) throw toProblem(r.error);
    return toWishlistDto(r.value, await this.queries.countItems(id));
  }

  @Post(':id/share-link')
  @HttpCode(200)
  async rotateShareLink(
    @User() user: CurrentUser,
    @Param('id', uuid) id: string,
  ): Promise<WishlistDto> {
    const r = await this.commands.rotateShareLink(user.id, id);
    if (!r.ok) throw toProblem(r.error);
    return toWishlistDto(r.value, await this.queries.countItems(id));
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@User() user: CurrentUser, @Param('id', uuid) id: string): Promise<void> {
    const r = await this.commands.delete(user.id, id);
    if (!r.ok) throw toProblem(r.error);
  }

  @Post(':id/items')
  @HttpCode(201)
  async addItem(
    @User() user: CurrentUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(AddItemRequestSchema)) body: AddItemRequest,
  ): Promise<WishlistItemDto> {
    const r = await this.commands.addItem(user.id, id, body);
    if (!r.ok) throw toProblem(r.error);
    return toItemDto(r.value, this.signer);
  }

  @Patch(':id/items/:itemId')
  async updateItem(
    @User() user: CurrentUser,
    @Param('id', uuid) id: string,
    @Param('itemId', uuid) itemId: string,
    @Body(new ZodValidationPipe(UpdateItemRequestSchema)) body: UpdateItemRequest,
  ): Promise<WishlistItemDto> {
    const r = await this.commands.updateItem(user.id, id, itemId, body);
    if (!r.ok) throw toProblem(r.error);
    return toItemDto(r.value, this.signer);
  }

  @Delete(':id/items/:itemId')
  @HttpCode(204)
  async removeItem(
    @User() user: CurrentUser,
    @Param('id', uuid) id: string,
    @Param('itemId', uuid) itemId: string,
  ): Promise<void> {
    const r = await this.commands.removeItem(user.id, id, itemId);
    if (!r.ok) throw toProblem(r.error);
  }
}
