import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  CreateStoreSuggestionRequestSchema,
  ReportRequestSchema,
  type CreateStoreSuggestionRequest,
  type ReportRequest,
  type StoreSuggestion as StoreSuggestionDto,
  type StoreSuggestionList,
} from '@w2f/contracts';
import type { FastifyReply } from 'fastify';
import { FixedWindowLimiter } from '../../../../shared/http/fixed-window-limiter.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import {
  StoreSuggestions,
  type StoreSuggestionError,
  type StoreSuggestionView,
} from '../../application/store-suggestions.js';
import { MAX_SUGGESTIONS_PER_PERSON_PER_DAY } from '../../domain/store-suggestion.js';
import type { ListAccess } from '../../domain/wishlist.js';
import { reportLimiter, tooManyReports } from './report-limiter.js';

const uuid = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

export function toSuggestionProblem(error: StoreSuggestionError): ProblemException {
  switch (error.kind) {
    case 'not_found':
      return new ProblemException({
        type: 'not_found',
        title: 'Lista, item ou link não encontrado',
        status: 404,
      });
    case 'friends_only':
      return new ProblemException({
        type: 'friends_only',
        title: 'Outras lojas é só para o dono da lista e os amigos confirmados dele',
        status: 403,
      });
    case 'invalid_store_link':
      return new ProblemException({
        type: 'invalid_store_link',
        title: 'Use um link de loja começando com https://, sem usuário ou senha no endereço',
        status: 422,
      });
    case 'duplicate_suggestion':
      return ProblemException.conflict(
        'duplicate_suggestion',
        'Esse link já foi sugerido para este item',
      );
    case 'too_many_suggestions':
      return new ProblemException({
        type: 'too_many_suggestions',
        title: 'Este item já tem links demais sugeridos',
        status: 422,
      });
    case 'cannot_report_own':
      return ProblemException.conflict('cannot_report_own', 'Você não pode denunciar o seu link');
  }
}

function toDto(s: StoreSuggestionView): StoreSuggestionDto {
  return {
    id: s.id,
    itemId: s.itemId,
    url: s.url,
    host: s.host,
    priceCents: s.priceCents,
    suggestedByName: s.suggestedByName,
    createdAt: s.createdAt.toISOString(),
    mine: s.mine,
    canRemove: s.canRemove,
  };
}

const linkAccess = (token: string): ListAccess => {
  if (!TOKEN.test(token)) throw toSuggestionProblem({ kind: 'not_found' });
  return { kind: 'link', token };
};

/**
 * "Outras lojas" (ADR-0038) on the three ways to reach a list: the owner's own list, a friend's
 * list, and a share link opened by a signed-in friend. The owner goes through the friend access
 * of their own list, which ListAccessResolver allows.
 */
@Controller('v1')
@UseGuards(AuthGuard)
export class StoreSuggestionsController {
  private readonly suggestLimiter = new FixedWindowLimiter(
    MAX_SUGGESTIONS_PER_PERSON_PER_DAY,
    24 * 60 * 60 * 1000,
  );

  constructor(private readonly suggestions: StoreSuggestions) {}

  // Owner

  @Get('wishlists/:id/store-suggestions')
  listOwn(
    @Param('id', uuid) id: string,
    @User() user: CurrentUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<StoreSuggestionList> {
    return this.list({ kind: 'friend', wishlistId: id, viewerId: user.id }, user.id, reply);
  }

  @Post('wishlists/:id/items/:itemId/store-suggestions')
  @HttpCode(201)
  suggestOwn(
    @Param('id', uuid) id: string,
    @Param('itemId', uuid) itemId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(CreateStoreSuggestionRequestSchema))
    body: CreateStoreSuggestionRequest,
  ): Promise<StoreSuggestionDto> {
    return this.suggest({ kind: 'friend', wishlistId: id, viewerId: user.id }, user, itemId, body);
  }

  @Delete('wishlists/:id/store-suggestions/:suggestionId')
  @HttpCode(204)
  removeOwn(
    @Param('id', uuid) id: string,
    @Param('suggestionId', uuid) suggestionId: string,
    @User() user: CurrentUser,
  ): Promise<void> {
    return this.remove({ kind: 'friend', wishlistId: id, viewerId: user.id }, user, suggestionId);
  }

  @Post('wishlists/:id/store-suggestions/:suggestionId/report')
  @HttpCode(204)
  reportOwn(
    @Param('id', uuid) id: string,
    @Param('suggestionId', uuid) suggestionId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(ReportRequestSchema)) body: ReportRequest,
  ): Promise<void> {
    return this.report(
      { kind: 'friend', wishlistId: id, viewerId: user.id },
      user,
      suggestionId,
      body,
    );
  }

  // Friend

  @Get('friend-wishlists/:id/store-suggestions')
  listFriend(
    @Param('id', uuid) id: string,
    @User() user: CurrentUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<StoreSuggestionList> {
    return this.list({ kind: 'friend', wishlistId: id, viewerId: user.id }, user.id, reply);
  }

  @Post('friend-wishlists/:id/items/:itemId/store-suggestions')
  @HttpCode(201)
  suggestFriend(
    @Param('id', uuid) id: string,
    @Param('itemId', uuid) itemId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(CreateStoreSuggestionRequestSchema))
    body: CreateStoreSuggestionRequest,
  ): Promise<StoreSuggestionDto> {
    return this.suggest({ kind: 'friend', wishlistId: id, viewerId: user.id }, user, itemId, body);
  }

  @Delete('friend-wishlists/:id/store-suggestions/:suggestionId')
  @HttpCode(204)
  removeFriend(
    @Param('id', uuid) id: string,
    @Param('suggestionId', uuid) suggestionId: string,
    @User() user: CurrentUser,
  ): Promise<void> {
    return this.remove({ kind: 'friend', wishlistId: id, viewerId: user.id }, user, suggestionId);
  }

  @Post('friend-wishlists/:id/store-suggestions/:suggestionId/report')
  @HttpCode(204)
  reportFriend(
    @Param('id', uuid) id: string,
    @Param('suggestionId', uuid) suggestionId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(ReportRequestSchema)) body: ReportRequest,
  ): Promise<void> {
    return this.report(
      { kind: 'friend', wishlistId: id, viewerId: user.id },
      user,
      suggestionId,
      body,
    );
  }

  // Share link (signed-in friends only; the service refuses everyone else)

  @Get('shared/:token/store-suggestions')
  listShared(
    @Param('token') token: string,
    @User() user: CurrentUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<StoreSuggestionList> {
    return this.list(linkAccess(token), user.id, reply);
  }

  @Post('shared/:token/items/:itemId/store-suggestions')
  @HttpCode(201)
  suggestShared(
    @Param('token') token: string,
    @Param('itemId', uuid) itemId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(CreateStoreSuggestionRequestSchema))
    body: CreateStoreSuggestionRequest,
  ): Promise<StoreSuggestionDto> {
    return this.suggest(linkAccess(token), user, itemId, body);
  }

  @Delete('shared/:token/store-suggestions/:suggestionId')
  @HttpCode(204)
  removeShared(
    @Param('token') token: string,
    @Param('suggestionId', uuid) suggestionId: string,
    @User() user: CurrentUser,
  ): Promise<void> {
    return this.remove(linkAccess(token), user, suggestionId);
  }

  @Post('shared/:token/store-suggestions/:suggestionId/report')
  @HttpCode(204)
  reportShared(
    @Param('token') token: string,
    @Param('suggestionId', uuid) suggestionId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(ReportRequestSchema)) body: ReportRequest,
  ): Promise<void> {
    return this.report(linkAccess(token), user, suggestionId, body);
  }

  private async list(
    access: ListAccess,
    viewerId: string,
    reply: FastifyReply,
  ): Promise<StoreSuggestionList> {
    const r = await this.suggestions.list(access, viewerId);
    if (!r.ok) throw toSuggestionProblem(r.error);
    // Names of friends: never cache in shared caches, never index.
    void reply.header('cache-control', 'private, no-store');
    void reply.header('x-robots-tag', 'noindex, nofollow');
    return { items: r.value.map(toDto) };
  }

  private async suggest(
    access: ListAccess,
    user: CurrentUser,
    itemId: string,
    body: CreateStoreSuggestionRequest,
  ): Promise<StoreSuggestionDto> {
    if (!this.suggestLimiter.hit(user.id)) {
      throw new ProblemException({
        type: 'too_many_requests',
        title: 'Muitos links sugeridos hoje. Tente amanhã.',
        status: 429,
      });
    }
    const r = await this.suggestions.suggest(access, user.id, itemId, {
      url: body.url,
      priceCents: body.priceCents ?? null,
    });
    if (!r.ok) throw toSuggestionProblem(r.error);
    return toDto({ ...r.value, suggestedByName: user.name, mine: true, canRemove: true });
  }

  private async remove(access: ListAccess, user: CurrentUser, suggestionId: string) {
    const r = await this.suggestions.remove(access, user.id, suggestionId);
    if (!r.ok) throw toSuggestionProblem(r.error);
  }

  private async report(
    access: ListAccess,
    user: CurrentUser,
    suggestionId: string,
    body: ReportRequest,
  ): Promise<void> {
    if (!reportLimiter.hit(user.id)) throw tooManyReports();
    const r = await this.suggestions.report(
      access,
      user.id,
      suggestionId,
      body.reason,
      body.details ?? null,
    );
    if (!r.ok) throw toSuggestionProblem(r.error);
  }
}
