import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AdminFeedbackQuerySchema,
  UpdateFeedbackRequestSchema,
  type AdminFeedback,
  type AdminFeedbackList,
  type AdminFeedbackQuery,
  type UpdateFeedbackRequest,
} from '@w2f/contracts';
import { AdminTokenGuard } from '../../../../shared/http/admin-token.guard.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { FeedbackInbox } from '../../application/feedback-inbox.js';
import type { FeedbackWithContact } from '../../application/ports.js';

const toDto = ({ userId, allowContact: _allow, ...f }: FeedbackWithContact): AdminFeedback => ({
  ...f,
  signedIn: userId !== null,
  createdAt: f.createdAt.toISOString(),
  updatedAt: f.updatedAt.toISOString(),
});

/** Maintainer-only feedback inbox (ADMIN_TOKEN, ADR-0037). */
@Controller('v1/admin/feedback')
@UseGuards(AdminTokenGuard)
export class FeedbackAdminController {
  constructor(private readonly inbox: FeedbackInbox) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(AdminFeedbackQuerySchema)) query: AdminFeedbackQuery,
  ): Promise<AdminFeedbackList> {
    const { items, counts } = await this.inbox.list(query);
    return { items: items.map(toDto), counts };
  }

  @Patch(':id')
  async update(
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 })) id: string,
    @Body(new ZodValidationPipe(UpdateFeedbackRequestSchema)) body: UpdateFeedbackRequest,
  ): Promise<AdminFeedback> {
    const r = await this.inbox.update(id, body);
    if (!r.ok)
      throw new ProblemException({ type: 'not_found', title: 'Não encontrado', status: 404 });
    return toDto(r.value);
  }
}
