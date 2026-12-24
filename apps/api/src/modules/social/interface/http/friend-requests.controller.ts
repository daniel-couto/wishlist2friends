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
  AcceptInviteResponse,
  FriendRequestLink,
  FriendRequestLinkPreview,
  FriendRequestList,
  FriendRequestResult,
  MyFriendRequestLink,
} from '@w2f/contracts';
import { FixedWindowLimiter } from '../../../../shared/http/fixed-window-limiter.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { FriendRequests, type FriendRequestError } from '../../application/friend-requests.js';
import type { FriendRequestLink as Link } from '../../domain/friend-request.js';

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const requestId = new ParseUUIDPipe({ errorHttpStatusCode: 404 });

function toProblem(error: FriendRequestError): ProblemException {
  switch (error.kind) {
    case 'not_found':
      return new ProblemException({
        type: 'not_found',
        title: 'Pedido ou link não encontrado',
        status: 404,
      });
    case 'own_link':
      return ProblemException.conflict('own_link', 'Este link é seu');
    case 'you_blocked':
      return ProblemException.conflict('you_blocked', 'Você bloqueou esta pessoa');
    case 'requests_full':
      return ProblemException.conflict(
        'requests_full',
        'Esta pessoa já tem muitos pedidos esperando resposta',
      );
  }
}

const tooMany = (title: string) =>
  new ProblemException({ type: 'too_many_requests', title, status: 429 });

const toLink = (link: Link): FriendRequestLink => ({
  token: link.token,
  expiresAt: link.expiresAt.toISOString(),
});

/** Reusable links that ask for friendship, and the owner's inbox of requests (ADR-0040). */
@Controller('v1/friends')
@UseGuards(AuthGuard)
export class FriendRequestsController {
  private readonly linkLimiter = new FixedWindowLimiter(20, DAY_MS);
  private readonly requestLimiter = new FixedWindowLimiter(20, DAY_MS);

  constructor(private readonly requests: FriendRequests) {}

  @Get('request-link')
  async myLink(@User() user: CurrentUser): Promise<MyFriendRequestLink> {
    const link = await this.requests.myLink(user.id);
    return { link: link && toLink(link) };
  }

  @Post('request-link')
  @HttpCode(201)
  async createLink(@User() user: CurrentUser): Promise<FriendRequestLink> {
    if (!this.linkLimiter.hit(user.id)) throw tooMany('Muitos links hoje. Tente amanhã.');
    return toLink(await this.requests.createLink(user.id));
  }

  @Delete('request-link')
  @HttpCode(204)
  async turnOffLink(@User() user: CurrentUser): Promise<void> {
    await this.requests.turnOffLink(user.id);
  }

  @Get('request-links/:token')
  async preview(
    @Param('token') token: string,
    @User() user: CurrentUser,
  ): Promise<FriendRequestLinkPreview> {
    if (!TOKEN.test(token)) throw toProblem({ kind: 'not_found' });
    const r = await this.requests.preview(token, user.id);
    if (!r.ok) throw toProblem(r.error);
    return r.value;
  }

  @Post('request-links/:token/requests')
  @HttpCode(200)
  async ask(
    @Param('token') token: string,
    @User() user: CurrentUser,
  ): Promise<FriendRequestResult> {
    if (!TOKEN.test(token)) throw toProblem({ kind: 'not_found' });
    if (!this.requestLimiter.hit(user.id)) throw tooMany('Muitos pedidos hoje. Tente amanhã.');
    const r = await this.requests.ask(token, user.id);
    if (!r.ok) throw toProblem(r.error);
    return r.value;
  }

  @Get('requests')
  async pending(@User() user: CurrentUser): Promise<FriendRequestList> {
    const items = await this.requests.pending(user.id);
    return {
      items: items.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        expiresAt: r.expiresAt.toISOString(),
      })),
    };
  }

  @Post('requests/:id/approve')
  @HttpCode(200)
  async approve(
    @Param('id', requestId) id: string,
    @User() user: CurrentUser,
  ): Promise<AcceptInviteResponse> {
    const r = await this.requests.approve(user.id, id);
    if (!r.ok) throw toProblem(r.error);
    return r.value;
  }

  @Post('requests/:id/decline')
  @HttpCode(204)
  async decline(@Param('id', requestId) id: string, @User() user: CurrentUser): Promise<void> {
    const r = await this.requests.decline(user.id, id);
    if (!r.ok) throw toProblem(r.error);
  }
}
