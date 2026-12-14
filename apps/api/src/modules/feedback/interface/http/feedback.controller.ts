import { Body, Controller, Inject, Post, Req, UseGuards } from '@nestjs/common';
import {
  SendFeedbackRequestSchema,
  type FeedbackReceipt,
  type SendFeedbackRequest,
} from '@w2f/contracts';
import type { FastifyRequest } from 'fastify';
import { ENV, type Env } from '../../../../config/env.js';
import { clientIp } from '../../../../shared/http/client-ip.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import {
  OptionalAuthGuard,
  User,
  type CurrentUser,
} from '../../../identity/interface/http/auth.guard.js';
import { FeedbackInbox } from '../../application/feedback-inbox.js';
import { accountFeedbackLimiter, anonymousFeedbackLimiter } from './feedback-limiters.js';

/** Anyone can send feedback; a session links it to the account (ADR-0037). */
@Controller('v1/feedback')
@UseGuards(OptionalAuthGuard)
export class FeedbackController {
  constructor(
    private readonly inbox: FeedbackInbox,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Post()
  async send(
    @Req() request: FastifyRequest,
    @User() user: CurrentUser | undefined,
    @Body(new ZodValidationPipe(SendFeedbackRequestSchema)) body: SendFeedbackRequest,
  ): Promise<FeedbackReceipt> {
    // The IP is used only as an in-memory rate-limit key, never stored (ADR-0034).
    const allowed = user
      ? accountFeedbackLimiter.hit(user.id)
      : anonymousFeedbackLimiter.hit(clientIp(request, this.env.CLIENT_IP_HEADER));
    if (!allowed) {
      throw new ProblemException({
        type: 'too_many_requests',
        title: 'Você já mandou muitas mensagens hoje. Obrigado! Tente de novo amanhã.',
        status: 429,
      });
    }
    const f = await this.inbox.send(user?.id ?? null, body);
    return { id: f.id, createdAt: f.createdAt.toISOString() };
  }
}
