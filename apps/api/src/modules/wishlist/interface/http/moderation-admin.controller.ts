import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SuspendRequestSchema, type AdminReportList, type SuspendRequest } from '@w2f/contracts';
import { AdminTokenGuard } from '../../../../shared/http/admin-token.guard.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { Moderation } from '../../application/moderation.js';
import { StoreSuggestions } from '../../application/store-suggestions.js';
import { toProblem } from './problems.js';
import { toSuggestionProblem } from './store-suggestions.controller.js';

const uuid = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });

/** Maintainer-only moderation (ADMIN_TOKEN). */
@Controller('v1/admin')
@UseGuards(AdminTokenGuard)
export class ModerationAdminController {
  constructor(
    private readonly moderation: Moderation,
    private readonly suggestions: StoreSuggestions,
  ) {}

  @Get('reports')
  async reports(): Promise<AdminReportList> {
    const open = await this.moderation.listOpen();
    return { items: open.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) };
  }

  @Post('wishlists/:id/suspend')
  @HttpCode(204)
  async suspend(
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(SuspendRequestSchema)) body: SuspendRequest,
  ): Promise<void> {
    const r = await this.moderation.suspend(id, body.reason);
    if (!r.ok) throw toProblem(r.error);
  }

  @Post('wishlists/:id/unsuspend')
  @HttpCode(204)
  async unsuspend(@Param('id', uuid) id: string): Promise<void> {
    const r = await this.moderation.unsuspend(id);
    if (!r.ok) throw toProblem(r.error);
  }

  @Post('reports/:id/resolve')
  @HttpCode(204)
  async resolveReport(@Param('id', uuid) id: string): Promise<void> {
    const r = await this.moderation.resolveReport(id);
    if (!r.ok) throw toProblem(r.error);
  }

  /** Removes a suggested store link after a report (ADR-0038); its reports go with it. */
  @Delete('store-suggestions/:id')
  @HttpCode(204)
  async removeSuggestion(@Param('id', uuid) id: string): Promise<void> {
    const r = await this.suggestions.removeByModerator(id);
    if (!r.ok) throw toSuggestionProblem(r.error);
  }
}
