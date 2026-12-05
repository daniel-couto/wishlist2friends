import {
  Body,
  Controller,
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
import { toProblem } from './problems.js';

const uuid = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });

/** Maintainer-only moderation (ADMIN_TOKEN). */
@Controller('v1/admin')
@UseGuards(AdminTokenGuard)
export class ModerationAdminController {
  constructor(private readonly moderation: Moderation) {}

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
}
