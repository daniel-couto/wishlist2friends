import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  CreatePoolRequestSchema,
  DeclareContributionRequestSchema,
  UpdatePoolRequestSchema,
  type Contribution,
  type CreatePoolRequest,
  type DeclareContributionRequest,
  type OwnerPool,
  type OwnerPoolList,
  type PoolViewList,
  type UpdatePoolRequest,
} from '@w2f/contracts';
import type { FastifyReply } from 'fastify';
import { FixedWindowLimiter } from '../../../../shared/http/fixed-window-limiter.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import {
  AuthGuard,
  OptionalAuthGuard,
  User,
  type CurrentUser,
} from '../../../identity/interface/http/auth.guard.js';
import type { ListAccess } from '../../application/ports.js';
import { Pools } from '../../application/pools.js';
import { toContributionDto, toOwnerPoolDto, toPoolProblem, toPoolViewDto } from './mappers.js';

const uuid = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;
const linkAccess = (token: string): ListAccess => {
  if (!TOKEN.test(token)) throw toPoolProblem({ kind: 'not_found' });
  return { kind: 'link', token };
};

/** Owner side of pools. */
@Controller('v1')
@UseGuards(AuthGuard)
export class OwnerPoolsController {
  constructor(private readonly pools: Pools) {}

  @Get('wishlists/:id/pools')
  async list(@Param('id', uuid) id: string, @User() user: CurrentUser): Promise<OwnerPoolList> {
    const r = await this.pools.listForOwner(user.id, id);
    if (!r.ok) throw toPoolProblem(r.error);
    return { items: r.value.map(toOwnerPoolDto) };
  }

  @Post('wishlists/:id/items/:itemId/pool')
  @HttpCode(201)
  async create(
    @Param('id', uuid) id: string,
    @Param('itemId', uuid) itemId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(CreatePoolRequestSchema)) body: CreatePoolRequest,
  ): Promise<OwnerPool> {
    const r = await this.pools.create(user.id, id, itemId, body.targetCents);
    if (!r.ok) throw toPoolProblem(r.error);
    return toOwnerPoolDto(r.value);
  }

  @Patch('pools/:poolId')
  async update(
    @Param('poolId', uuid) poolId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(UpdatePoolRequestSchema)) body: UpdatePoolRequest,
  ): Promise<OwnerPool> {
    const r = await this.pools.update(user.id, poolId, body);
    if (!r.ok) throw toPoolProblem(r.error);
    return toOwnerPoolDto(r.value);
  }

  @Post('pools/:poolId/contributions/:contributionId/confirm')
  @HttpCode(200)
  async confirm(
    @Param('poolId', uuid) poolId: string,
    @Param('contributionId', uuid) contributionId: string,
    @User() user: CurrentUser,
  ): Promise<OwnerPool> {
    const r = await this.pools.decide(user.id, poolId, contributionId, 'confirmed');
    if (!r.ok) throw toPoolProblem(r.error);
    return toOwnerPoolDto(r.value);
  }

  @Post('pools/:poolId/contributions/:contributionId/reject')
  @HttpCode(200)
  async reject(
    @Param('poolId', uuid) poolId: string,
    @Param('contributionId', uuid) contributionId: string,
    @User() user: CurrentUser,
  ): Promise<OwnerPool> {
    const r = await this.pools.decide(user.id, poolId, contributionId, 'rejected');
    if (!r.ok) throw toPoolProblem(r.error);
    return toOwnerPoolDto(r.value);
  }

  @Delete('pools/:poolId/contributions/:contributionId')
  @HttpCode(204)
  async withdraw(
    @Param('poolId', uuid) poolId: string,
    @Param('contributionId', uuid) contributionId: string,
    @User() user: CurrentUser,
  ): Promise<void> {
    const r = await this.pools.withdraw(user.id, poolId, contributionId);
    if (!r.ok) throw toPoolProblem(r.error);
  }
}

/** Friend side: pools of a list reached by share link or friendship. */
@Controller('v1')
export class FriendPoolsController {
  /** Declarations per user per hour. */
  private readonly limiter = new FixedWindowLimiter(20, 60 * 60 * 1000);

  constructor(private readonly pools: Pools) {}

  @Get('shared/:token/pools')
  @UseGuards(OptionalAuthGuard)
  async sharedPools(
    @Param('token') token: string,
    @User() user: CurrentUser | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<PoolViewList> {
    return this.view(linkAccess(token), user?.id ?? null, reply);
  }

  @Get('friend-wishlists/:id/pools')
  @UseGuards(AuthGuard)
  async friendPools(
    @Param('id', uuid) wishlistId: string,
    @User() user: CurrentUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<PoolViewList> {
    return this.view({ kind: 'friend', wishlistId, viewerId: user.id }, user.id, reply);
  }

  @Post('shared/:token/pools/:poolId/contributions')
  @UseGuards(AuthGuard)
  @HttpCode(201)
  async declareShared(
    @Param('token') token: string,
    @Param('poolId', uuid) poolId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(DeclareContributionRequestSchema)) body: DeclareContributionRequest,
  ): Promise<Contribution> {
    return this.declare(linkAccess(token), poolId, user.id, body);
  }

  @Post('friend-wishlists/:id/pools/:poolId/contributions')
  @UseGuards(AuthGuard)
  @HttpCode(201)
  async declareFriend(
    @Param('id', uuid) wishlistId: string,
    @Param('poolId', uuid) poolId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(DeclareContributionRequestSchema)) body: DeclareContributionRequest,
  ): Promise<Contribution> {
    return this.declare({ kind: 'friend', wishlistId, viewerId: user.id }, poolId, user.id, body);
  }

  private async view(
    access: ListAccess,
    viewerId: string | null,
    reply: FastifyReply,
  ): Promise<PoolViewList> {
    const r = await this.pools.viewForList(access, viewerId);
    if (!r.ok) throw toPoolProblem(r.error);
    // Pix keys can be personal data: never cache in shared caches, never index (prompt §7).
    void reply.header('cache-control', 'private, no-store');
    void reply.header('x-robots-tag', 'noindex, nofollow');
    return { items: r.value.map(toPoolViewDto) };
  }

  private async declare(
    access: ListAccess,
    poolId: string,
    userId: string,
    body: DeclareContributionRequest,
  ): Promise<Contribution> {
    if (!this.limiter.hit(userId)) {
      throw new ProblemException({
        type: 'too_many_requests',
        title: 'Muitas contribuições declaradas. Tente mais tarde.',
        status: 429,
      });
    }
    const r = await this.pools.declare(access, poolId, userId, {
      amountCents: body.amountCents,
      message: body.message ?? null,
      anonymous: body.anonymous,
    });
    if (!r.ok) throw toPoolProblem(r.error);
    return toContributionDto(r.value);
  }
}
