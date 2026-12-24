import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  GiftIdeasQuerySchema,
  GiftNoticesSchema,
  type GiftIdeaList,
  type GiftIdeasQuery,
  type GiftNotices as GiftNoticesDto,
  type PriceDropList,
  type WeeklyWish as WeeklyWishDto,
} from '@w2f/contracts';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { IMAGE_SIGNER, type ImageUrlSigner } from '../../../../shared/net/image-signer.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { GiftIdeas } from '../../application/gift-ideas.js';
import { GiftNotices } from '../../application/gift-notices.js';
import { PriceDrops } from '../../application/price-drops.js';
import { WeeklyWish } from '../../application/weekly-wish.js';
import { toGiftIdeaDto } from './mappers.js';

/** Giving for no special reason: ideas taken from friends' lists (ADR-0047, ADR-0048). */
@Controller('v1')
@UseGuards(AuthGuard)
export class GivingController {
  constructor(
    private readonly ideas: GiftIdeas,
    private readonly drops: PriceDrops,
    private readonly weekly: WeeklyWish,
    private readonly notices: GiftNotices,
    @Inject(IMAGE_SIGNER) private readonly signer: ImageUrlSigner,
  ) {}

  @Get('gift-ideas')
  @Header('cache-control', 'private, no-store')
  async underBudget(
    @User() user: CurrentUser,
    @Query(new ZodValidationPipe(GiftIdeasQuerySchema)) query: GiftIdeasQuery,
  ): Promise<GiftIdeaList> {
    const wishes = await this.ideas.underBudget(user.id, query.maxCents);
    return { items: wishes.map((w) => toGiftIdeaDto(w, this.signer)) };
  }

  @Get('price-drops')
  @Header('cache-control', 'private, no-store')
  async priceDrops(@User() user: CurrentUser): Promise<PriceDropList> {
    const drops = await this.drops.forFriendsOf(user.id);
    return {
      items: drops.map((d) => ({
        ...toGiftIdeaDto(d, this.signer),
        fromCents: d.fromCents,
        mine: d.mine,
      })),
    };
  }

  @Get('weekly-wish')
  @Header('cache-control', 'private, no-store')
  async weeklyWish(@User() user: CurrentUser): Promise<WeeklyWishDto> {
    const wish = await this.weekly.of(user.id);
    return { item: wish && toGiftIdeaDto(wish, this.signer) };
  }

  @Get('gift-notices')
  @Header('cache-control', 'private, no-store')
  getNotices(@User() user: CurrentUser): Promise<GiftNoticesDto> {
    return this.notices.preferences(user.id);
  }

  @Put('gift-notices')
  @HttpCode(204)
  async setNotices(
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(GiftNoticesSchema)) body: GiftNoticesDto,
  ): Promise<void> {
    await this.notices.save(user.id, body);
  }
}
