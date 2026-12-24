import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ReportRequestSchema,
  WriteGiftNoteSchema,
  type AdminGiftNoteReportList,
  type GiftNoteBox,
  type ReportRequest,
  type WriteGiftNote,
} from '@w2f/contracts';
import type { Result } from '@w2f/domain';
import { AdminTokenGuard } from '../../../../shared/http/admin-token.guard.js';
import { FixedWindowLimiter } from '../../../../shared/http/fixed-window-limiter.js';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { GiftNotes, type GiftNoteError } from '../../application/gift-notes.js';

const uuid = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });

/** Reports of notes per user per day, the same limit as for lists (ADR-0023). */
const reportLimiter = new FixedWindowLimiter(10, 24 * 60 * 60 * 1000);

const PROBLEMS: Record<GiftNoteError, { title: string; status: number }> = {
  not_found: { title: 'Bilhete ou reserva não encontrado', status: 404 },
  already_delivered: { title: 'Este bilhete já foi entregue', status: 409 },
  not_friends: { title: 'O bilhete só chega a quem é seu amigo aqui', status: 409 },
};

function orThrow(result: Result<void, GiftNoteError>): void {
  if (!result.ok) throw new ProblemException({ type: result.error, ...PROBLEMS[result.error] });
}

/** Notes that go with a gift, shown to the recipient only after delivery (ADR-0049). */
@Controller('v1/gift-notes')
@UseGuards(AuthGuard)
export class GiftNotesController {
  constructor(private readonly notes: GiftNotes) {}

  @Get()
  @Header('cache-control', 'private, no-store')
  async box(@User() user: CurrentUser): Promise<GiftNoteBox> {
    const { written, received } = await this.notes.box(user.id);
    return {
      written: written.map((n) => ({ ...n, deliveredAt: n.deliveredAt?.toISOString() ?? null })),
      received: received.map((n) => ({ ...n, deliveredAt: n.deliveredAt.toISOString() })),
    };
  }

  @Put('items/:itemId')
  @HttpCode(204)
  async write(
    @Param('itemId', uuid) itemId: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(WriteGiftNoteSchema)) body: WriteGiftNote,
  ): Promise<void> {
    orThrow(await this.notes.write(user.id, itemId, body.message));
  }

  @Post(':id/deliver')
  @HttpCode(204)
  async deliver(@Param('id', uuid) id: string, @User() user: CurrentUser): Promise<void> {
    orThrow(await this.notes.deliver(user.id, id));
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', uuid) id: string, @User() user: CurrentUser): Promise<void> {
    orThrow(await this.notes.remove(user.id, id));
  }

  @Post(':id/report')
  @HttpCode(204)
  async report(
    @Param('id', uuid) id: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(ReportRequestSchema)) body: ReportRequest,
  ): Promise<void> {
    if (!reportLimiter.hit(user.id)) {
      throw new ProblemException({
        type: 'too_many_requests',
        title: 'Muitas denúncias hoje. Tente amanhã.',
        status: 429,
      });
    }
    orThrow(await this.notes.report(user.id, id, body.reason, body.details ?? null));
  }
}

/** Maintainer-only moderation (ADMIN_TOKEN). */
@Controller('v1/admin/gift-note-reports')
@UseGuards(AdminTokenGuard)
export class GiftNoteReportsAdminController {
  constructor(private readonly notes: GiftNotes) {}

  @Get()
  @Header('cache-control', 'private, no-store')
  async open(): Promise<AdminGiftNoteReportList> {
    const items = await this.notes.openReports();
    return { items: items.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) };
  }

  @Post(':id/resolve')
  @HttpCode(204)
  async resolve(@Param('id', uuid) id: string): Promise<void> {
    orThrow(await this.notes.resolveReport(id));
  }
}
