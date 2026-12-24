import { Controller, Get, Header, Inject, Query, UseGuards } from '@nestjs/common';
import { GiftIdeasQuerySchema, type GiftIdeaList, type GiftIdeasQuery } from '@w2f/contracts';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { IMAGE_SIGNER, type ImageUrlSigner } from '../../../../shared/net/image-signer.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { GiftIdeas } from '../../application/gift-ideas.js';
import { toGiftIdeaDto } from './mappers.js';

/** Giving for no special reason: ideas taken from friends' lists (ADR-0047). */
@Controller('v1/gift-ideas')
@UseGuards(AuthGuard)
export class GivingController {
  constructor(
    private readonly ideas: GiftIdeas,
    @Inject(IMAGE_SIGNER) private readonly signer: ImageUrlSigner,
  ) {}

  @Get()
  @Header('cache-control', 'private, no-store')
  async underBudget(
    @User() user: CurrentUser,
    @Query(new ZodValidationPipe(GiftIdeasQuerySchema)) query: GiftIdeasQuery,
  ): Promise<GiftIdeaList> {
    const wishes = await this.ideas.underBudget(user.id, query.maxCents);
    return { items: wishes.map((w) => toGiftIdeaDto(w, this.signer)) };
  }
}
